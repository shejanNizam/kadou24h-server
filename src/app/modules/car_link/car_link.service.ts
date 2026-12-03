import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errorHelpers/AppError";
import { AuditLogServices } from "../audit_log/audit_log.service";
import { Town } from "../town/town.model";
import { ICarLinkInitial } from "./car_link.interface";
import { CarLink } from "./car_link.model";

type CarLinkInput = Omit<Partial<ICarLinkInitial>, "townA" | "townB" | "estimatedHours"> & {
  townA?: string;
  townB?: string;
  estimatedHours?: number | null;
};

const townFields = "name region kind homeDelivery isActive";

/** Admin list, both towns filled in; `townId` keeps the links of one town. */
const getCarLinks = async (query: { townId?: string }) => {
  const filter = query.townId ? { $or: [{ townA: query.townId }, { townB: query.townId }] } : {};
  return CarLink.find(filter).populate("townA", townFields).populate("townB", townFields).sort({ createdAt: -1 }).lean();
};

/** The active links between active towns: what the route search uses */
const getActiveLinks = async () => {
  const links = await CarLink.find({ isActive: true }).populate("townA", "isActive").populate("townB", "isActive").lean();
  return links
    .filter((l) => (l.townA as unknown as { isActive?: boolean })?.isActive && (l.townB as unknown as { isActive?: boolean })?.isActive)
    .map((l) => ({
      a: String((l.townA as unknown as { _id: Types.ObjectId })._id),
      b: String((l.townB as unknown as { _id: Types.ObjectId })._id),
      price: l.price,
      hours: l.estimatedHours ?? undefined,
    }));
};

const createCarLink = async (payload: CarLinkInput, actorId: string) => {
  const ids = [payload.townA as string, payload.townB as string];
  if (ids[0] === ids[1]) throw new AppError(httpStatus.BAD_REQUEST, "CAR_LINK_SAME_TOWN");
  const towns = await Town.find({ _id: { $in: ids } }, { name: 1 });
  if (towns.length !== 2) throw new AppError(httpStatus.NOT_FOUND, "TOWN_NOT_FOUND");

  // One document per pair, whatever the order the team picked them in
  const [townA, townB] = [...ids].sort();
  if (await CarLink.exists({ townA, townB })) {
    const names = towns.map((t) => t.name);
    throw new AppError(httpStatus.CONFLICT, "CAR_LINK_EXISTS", { from: names[0], to: names[1] });
  }
  const link = await CarLink.create({
    townA,
    townB,
    price: payload.price,
    estimatedHours: payload.estimatedHours ?? undefined,
    isActive: payload.isActive ?? true,
    updatedBy: actorId,
  });
  await AuditLogServices.record({
    actorId,
    action: "car_link.create",
    targetType: "car_link",
    targetId: String(link._id),
    after: { townA, townB, price: link.price, estimatedHours: link.estimatedHours },
  });
  return link;
};

const updateCarLink = async (id: string, payload: CarLinkInput, actorId: string) => {
  const link = await CarLink.findById(id);
  if (!link) throw new AppError(httpStatus.NOT_FOUND, "CAR_LINK_NOT_FOUND");
  const before = { price: link.price, estimatedHours: link.estimatedHours, isActive: link.isActive };

  const { estimatedHours, ...rest } = payload;
  link.set({ ...rest, updatedBy: actorId });
  // null clears the time
  if (estimatedHours !== undefined) link.estimatedHours = estimatedHours ?? undefined;
  await link.save();

  await AuditLogServices.record({
    actorId,
    action: "car_link.update",
    targetType: "car_link",
    targetId: id,
    before,
    after: payload as Record<string, unknown>,
  });
  return link;
};

/** Orders keep their own copy of the route, so a link entered by mistake can be removed */
const deleteCarLink = async (id: string, actorId: string) => {
  const link = await CarLink.findByIdAndDelete(id);
  if (!link) throw new AppError(httpStatus.NOT_FOUND, "CAR_LINK_NOT_FOUND");
  await AuditLogServices.record({
    actorId,
    action: "car_link.delete",
    targetType: "car_link",
    targetId: id,
    before: { townA: String(link.townA), townB: String(link.townB), price: link.price },
  });
  return null;
};

export const CarLinkServices = {
  getCarLinks,
  getActiveLinks,
  createCarLink,
  updateCarLink,
  deleteCarLink,
};
