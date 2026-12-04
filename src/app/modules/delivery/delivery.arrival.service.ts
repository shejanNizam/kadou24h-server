/**
 * Town routes (v2, docs/INTERCITY_PLAN.md §6): a car driver carries several parcels at once and
 * taps "Arrivé à {town}" once for all of them. Then the next moto or car is looked for, and the
 * customers who collect there are told. A parcel not collected after
 * settings.intercity.pickupReminderDays: the customer and the team are reminded once; nothing
 * is cancelled. The team sees those parcels in a list.
 */
import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errorHelpers/AppError";
import { emitToDelivery } from "../../../socket/socket";
import { logger } from "../../utils/logger";
import { Notify } from "../notification/notification.events";
import { SubOrder } from "../order/sub_order.model";
import { RiderProfile } from "../rider_profile/rider_profile.model";
import { SettingsServices } from "../settings/settings.service";
import { ADMIN_ROLES, UserStatus } from "../user/user.interface";
import { User } from "../user/user.model";
import { DeliveryStatus, EndpointKind, LegType } from "./delivery.interface";
import { Delivery } from "./delivery.model";
import { DeliveryDispatch } from "./delivery.dispatch.service";

const DAY = 24 * 60 * 60 * 1000;
const CARRYING = [DeliveryStatus.picked_up, DeliveryStatus.in_transit];

/** "Arrivé à {town}": every parcel I carry to that town, in one tap */
const markArrived = async (riderUserId: string, townId: string) => {
  const rider = await RiderProfile.findOne({ userId: riderUserId }).select("_id").lean();
  if (!rider) throw new AppError(httpStatus.FORBIDDEN, "RIDER_PROFILE_NOT_FOUND");

  const legs = await Delivery.find({
    riderId: rider._id,
    legType: LegType.line_haul,
    toTownId: townId,
    status: { $in: CARRYING },
    arrivedAt: { $exists: false },
  }).lean();
  if (!legs.length) throw new AppError(httpStatus.BAD_REQUEST, "NOTHING_TO_ARRIVE");

  const now = new Date();
  let arrived = 0;
  for (const leg of legs) {
    const marked = await Delivery.updateOne(
      { _id: leg._id, status: { $in: CARRYING }, arrivedAt: { $exists: false } },
      { $set: { arrivedAt: now, status: DeliveryStatus.in_transit } },
    );
    if (!marked.modifiedCount) continue;
    arrived++;
    const town = leg.toTownName ?? leg.toName;
    const subOrder = await SubOrder.findByIdAndUpdate(leg.subOrderId, {
      $push: { timeline: { status: "arrived", params: { leg: leg.legNumber, place: town }, byUserId: new Types.ObjectId(riderUserId), at: now } },
    })
      .select("customerId subOrderNumber")
      .lean();
    emitToDelivery(String(leg._id), "delivery:status_changed", { status: DeliveryStatus.in_transit, arrivedAt: now });
    if (leg.toKind === EndpointKind.customer) {
      // Collected here: the customer comes with their code
      if (subOrder) Notify.parcelArrived(subOrder.customerId, leg, subOrder.subOrderNumber, town);
    } else {
      // The next moto (to the door) or car can be looked for now
      DeliveryDispatch.openLegsSoon(leg.subOrderId);
    }
  }
  return { arrived, townId, town: legs[0].toTownName ?? legs[0].toName };
};

/** Parcels that arrived and wait for their customer (oldest first) */
const waitingFilter = () => ({
  legType: LegType.line_haul,
  toKind: EndpointKind.customer,
  arrivedAt: { $exists: true },
  status: { $in: CARRYING },
});

/** The team's "parcels waiting" list: where, since when, the driver and the customer */
const getWaitingParcels = async () => {
  const legs = await Delivery.find(waitingFilter())
    .sort({ arrivedAt: 1 })
    .limit(200)
    .populate({ path: "riderId", select: "userId", populate: { path: "userId", select: "name phone" } })
    .populate("subOrderId", "subOrderNumber total")
    .populate("orderId", "orderNumber addressSnapshot.fullName addressSnapshot.phone paymentMethod")
    .lean();
  const now = Date.now();
  return legs.map((leg) => {
    const rider = leg.riderId as unknown as { userId?: { name?: string; phone?: string } } | undefined;
    const subOrder = leg.subOrderId as unknown as { _id: Types.ObjectId; subOrderNumber?: string; total?: number } | undefined;
    const order = leg.orderId as unknown as
      | { _id: Types.ObjectId; orderNumber?: string; paymentMethod?: string; addressSnapshot?: { fullName?: string; phone?: string } }
      | undefined;
    return {
      _id: leg._id,
      town: leg.toTownName ?? leg.toName,
      arrivedAt: leg.arrivedAt,
      waitingDays: Math.floor((now - (leg.arrivedAt as Date).getTime()) / DAY),
      pickupReminderAt: leg.pickupReminderAt,
      collectsCash: leg.collectsCash,
      subOrder: subOrder && { _id: subOrder._id, subOrderNumber: subOrder.subOrderNumber, total: subOrder.total },
      order: order && { _id: order._id, orderNumber: order.orderNumber, paymentMethod: order.paymentMethod },
      customer: { name: order?.addressSnapshot?.fullName, phone: order?.addressSnapshot?.phone },
      driver: { name: rider?.userId?.name, phone: rider?.userId?.phone },
    };
  });
};

/** Not collected after the reminder delay: the customer and the team are told, once */
const remindUncollected = async () => {
  const settings = await SettingsServices.getSettings();
  const days = settings.intercity?.pickupReminderDays ?? 3;
  const legs = await Delivery.find({
    ...waitingFilter(),
    arrivedAt: { $lte: new Date(Date.now() - days * DAY) },
    pickupReminderAt: { $exists: false },
  }).lean();
  if (!legs.length) return 0;

  const staffIds = (await User.find({ roles: { $in: ADMIN_ROLES }, status: UserStatus.active }).select("_id").lean()).map(
    (u) => u._id as Types.ObjectId,
  );
  let sent = 0;
  for (const leg of legs) {
    const marked = await Delivery.updateOne({ _id: leg._id, pickupReminderAt: { $exists: false } }, { $set: { pickupReminderAt: new Date() } });
    if (!marked.modifiedCount) continue;
    const subOrder = await SubOrder.findById(leg.subOrderId).select("customerId subOrderNumber").lean();
    if (!subOrder) continue;
    const waited = Math.floor((Date.now() - (leg.arrivedAt as Date).getTime()) / DAY);
    Notify.pickupReminder(subOrder.customerId, leg, subOrder.subOrderNumber, leg.toTownName ?? leg.toName, waited, staffIds);
    sent++;
  }
  return sent;
};

const SWEEP_EVERY_MS = Number(process.env.PICKUP_REMINDER_SWEEP_MS) || 60 * 60_000;

/** Hourly: parcels waiting too long to be collected (server start) */
const startPickupReminderSweep = () => {
  const run = () =>
    remindUncollected().catch((error) =>
      logger.error("Pickup reminder sweep failed", { error: error instanceof Error ? error.message : error }),
    );
  void run();
  const timer = setInterval(run, SWEEP_EVERY_MS);
  timer.unref();
  return timer;
};

export const DeliveryArrival = { markArrived, getWaitingParcels, remindUncollected, startPickupReminderSweep };
