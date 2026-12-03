import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errorHelpers/AppError";
import { ILatLng } from "../../interfaces/common.types";
import { CarLinkServices } from "../car_link/car_link.service";
import { DeliveryRateType, DeliveryVehicleType } from "../delivery_rate/delivery_rate.interface";
import { calculateDistanceKm, DeliveryRateServices } from "../delivery_rate/delivery_rate.service";
import type { ISubOrderRoute, ReceiveChoice } from "../order/order.interface";
import { SettingsServices } from "../settings/settings.service";
import { ITown } from "../town/town.interface";
import { Town } from "../town/town.model";
import { TownServices } from "../town/town.service";
import { IVendorProfile } from "../vendor_profile/vendor_profile.interface";
import { VendorProfile } from "../vendor_profile/vendor_profile.model";
import { planRoute, PlanTown, RoutePlan } from "./delivery_route.planner";

type Point = [number, number]; // [lng, lat]
type Plan = Extract<RoutePlan, { type: "route" }>;

/** An address or store saved before the town list is in the town nearest to its pin, within this */
const INFER_TOWN_KM = 40;

const planTown = (town: Pick<ITown, "_id" | "name" | "homeDelivery">): PlanTown => ({
  id: String(town._id),
  name: town.name,
  homeDelivery: Boolean(town.homeDelivery),
});

/** Settings, active car links and town names: loaded once per quote or checkout */
const loadContext = async () => {
  const [settings, links, towns] = await Promise.all([
    SettingsServices.getSettings(),
    CarLinkServices.getActiveLinks(),
    Town.find({ isActive: true }, { name: 1 }).lean(),
  ]);
  const names = new Map(towns.map((t) => [String(t._id), t.name]));
  return {
    links,
    nameOf: (id: string) => names.get(id) ?? "",
    homeDeliveryKm: settings.intercity?.homeDeliveryKm ?? 10,
    fees: { firstMile: settings.intercity?.firstMileFee ?? 10000, lastMile: settings.intercity?.lastMileFee ?? 10000 },
  };
};
type RouteContext = Awaited<ReturnType<typeof loadContext>>;

/** The town of a store or address: its townId, else the town of its typed city, else the town of its pin */
const inferTown = async (input: { townId?: Types.ObjectId | string; city?: string; point?: Point }) => {
  const townId = input.townId ?? (input.city ? (await TownServices.townFields({ city: input.city })).townId : undefined);
  const town = townId ? await Town.findOne({ _id: townId, isActive: true }) : null;
  if (town) return town;
  return input.point ? TownServices.townNear(input.point, INFER_TOWN_KM) : null;
};

const storeTown = async (vendor: Pick<IVendorProfile, "storeName" | "address">) => {
  const town = await inferTown({
    townId: vendor.address?.townId,
    city: vendor.address?.city,
    point: vendor.address?.location?.coordinates as Point | undefined,
  });
  if (!town) throw new AppError(httpStatus.BAD_REQUEST, "STORE_TOWN_UNKNOWN", { store: vendor.storeName ?? "" });
  return town;
};

/** "home" and "pickup" plans between two towns (the same plan twice when the door isn't possible) */
const planBoth = (ctx: RouteContext, from: ITown, to: ITown, customer?: Point) => {
  const base = {
    from: planTown(from),
    to: planTown(to),
    links: ctx.links,
    addressKm: customer ? calculateDistanceKm(customer, to.center.coordinates as Point) : undefined,
    homeDeliveryKm: ctx.homeDeliveryKm,
    fees: ctx.fees,
  };
  const home = planRoute({ ...base, receive: "home" });
  const pickup = home.type === "route" && home.homeAvailable ? planRoute({ ...base, receive: "pickup" }) : home;
  return { home, pickup };
};

/** Same town with motos: today's moto delivery, priced by distance */
const localFee = async (town: ITown, storeLocation?: Point, customer?: Point) => {
  const center = town.center.coordinates as Point;
  return DeliveryRateServices.calculateDeliveryFee({
    type: DeliveryRateType.local,
    vendorLocation: storeLocation ?? center,
    // Without one of the two positions: the town's minimum ("from")
    customerLocation: customer ?? storeLocation ?? center,
    city: town.name,
    vehicleType: DeliveryVehicleType.motorbike,
  });
};

/** What the customer sees of a plan: towns and prices, never stations */
const presentPlan = (ctx: RouteContext, plan: Plan) => ({
  receive: plan.receive,
  towns: plan.townIds.map(ctx.nameOf),
  steps: plan.steps.map((s) => ({ kind: s.kind, from: ctx.nameOf(s.fromTownId), to: ctx.nameOf(s.toTownId), fee: s.fee })),
  total: plan.total,
  estimatedHours: plan.estimatedHours,
  // Where the customer collects (the driver writes in the chat where to meet)
  pickupTown: plan.receive === "home" ? undefined : ctx.nameOf(plan.endTownId),
  shortened: plan.shortened,
});

/** The sub-order's copy of a plan: the legs are built from it, prices never change after checkout */
const snapshotOf = (ctx: RouteContext, plan: Plan): ISubOrderRoute => {
  const id = (s: string) => new Types.ObjectId(s);
  return {
    local: false,
    receive: plan.receive,
    towns: plan.townIds.map((t) => ({ townId: id(t), name: ctx.nameOf(t) })),
    steps: plan.steps.map((s) => ({
      kind: s.kind,
      fromTownId: id(s.fromTownId),
      toTownId: id(s.toTownId),
      fromName: ctx.nameOf(s.fromTownId),
      toName: ctx.nameOf(s.toTownId),
      fee: s.fee,
      hours: s.hours,
    })),
    total: plan.total,
    estimatedHours: plan.estimatedHours,
    pickupTown: plan.receive === "home" ? undefined : { townId: id(plan.endTownId), name: ctx.nameOf(plan.endTownId) },
    shortened: plan.shortened,
  };
};

interface QuoteInput {
  from: ITown;
  to: ITown;
  /** The delivery address: measures the home delivery distance (unknown = close enough) */
  customer?: ILatLng;
  /** The store's position, for the price of a delivery inside a town */
  storeLocation?: Point;
}

/**
 * The ways a parcel from one town can reach a customer in another: "home" (when a moto can
 * bring it to the door) and "pickup". Customers see towns and prices only, never stations.
 */
const routeOptions = async ({ from, to, customer, storeLocation }: QuoteInput) => {
  const ctx = await loadContext();
  const customerPoint: Point | undefined = customer ? [customer.lng, customer.lat] : undefined;
  const { home, pickup } = planBoth(ctx, from, to, customerPoint);

  if (home.type === "none") throw new AppError(httpStatus.BAD_REQUEST, "NO_ROUTE_TO_TOWN", { town: to.name });

  if (home.type === "local") {
    const rate = await localFee(from, storeLocation, customerPoint);
    const name = from.name;
    return [
      {
        receive: "home" as const,
        towns: [name],
        steps: [{ kind: "moto" as const, from: name, to: name, fee: rate.fee }],
        total: rate.fee,
        distanceKm: rate.distanceKm,
        approximate: !customerPoint || !storeLocation,
        shortened: false,
      },
    ];
  }

  if (!home.homeAvailable || pickup.type !== "route") return [presentPlan(ctx, home)];
  return [presentPlan(ctx, home), presentPlan(ctx, pickup)];
};

/**
 * GET /delivery-quote: "Livraison vers Labé : 45 000 GNF" on the product page and the store
 * page, before checkout. From a store (vendorId) or, for the team, from a town (fromTownId).
 */
const quote = async (query: { vendorId?: string; fromTownId?: string; townId: string; lat?: number; lng?: number }) => {
  let from: ITown;
  let storeLocation: Point | undefined;
  if (query.vendorId) {
    const vendor = await VendorProfile.findById(query.vendorId, { storeName: 1, address: 1 });
    if (!vendor) throw new AppError(httpStatus.NOT_FOUND, "STORE_NOT_FOUND");
    from = await storeTown(vendor);
    storeLocation = vendor.address?.location?.coordinates as Point | undefined;
  } else {
    from = await TownServices.resolveTown(query.fromTownId as string);
  }
  const to = await TownServices.resolveTown(query.townId);
  const customer = query.lat !== undefined && query.lng !== undefined ? { lat: query.lat, lng: query.lng } : undefined;

  const options = await routeOptions({ from, to, customer, storeLocation });
  return {
    from: { _id: from._id, name: from.name },
    to: { _id: to._id, name: to.name, homeDelivery: to.homeDelivery },
    options,
  };
};

/**
 * Checkout (v2): the customer's town, from the address (townId, typed city or pin). An address
 * far from every town can't be routed: the customer picks its town.
 */
const customerTown = async (address: { townId?: Types.ObjectId; city?: string; location: { coordinates: number[] } }) => {
  const town = await inferTown({ townId: address.townId, city: address.city, point: address.location.coordinates as Point });
  if (!town) throw new AppError(httpStatus.BAD_REQUEST, "ADDRESS_TOWN_REQUIRED");
  return town;
};

/**
 * Checkout (v2): how one store's part reaches the customer, with the customer's choice applied.
 * "home" falls back to collecting when the door isn't possible (the summary says so before
 * payment). Returns the fee, the snapshot kept on the sub-order and what each choice would cost.
 */
const checkoutRoute = async (input: {
  ctx: RouteContext;
  store: Pick<IVendorProfile, "storeName" | "address">;
  to: ITown;
  customer: Point;
  receive: ReceiveChoice;
}) => {
  const { ctx, store, to, customer } = input;
  const from = await storeTown(store);
  const storeLocation = store.address?.location?.coordinates as Point | undefined;
  const { home, pickup } = planBoth(ctx, from, to, customer);

  if (home.type === "none") {
    throw new AppError(httpStatus.BAD_REQUEST, "NO_ROUTE_FROM_STORE", { store: store.storeName ?? "", town: to.name });
  }

  if (home.type === "local") {
    const rate = await localFee(from, storeLocation, customer);
    const town = { townId: from._id as Types.ObjectId, name: from.name };
    const route: ISubOrderRoute = {
      local: true,
      receive: "home",
      towns: [town],
      steps: [{ kind: "moto", fromTownId: town.townId, toTownId: town.townId, fromName: town.name, toName: town.name, fee: rate.fee }],
      total: rate.fee,
      shortened: false,
    };
    return { fee: rate.fee, distanceKm: rate.distanceKm, route, options: { home: rate.fee } };
  }

  const chosen = input.receive === "pickup" && pickup.type === "route" ? pickup : home;
  // Collecting at the store comes with the parcel pickup by code (step 4 of the plan)
  if (chosen.receive === "pickup_store") {
    throw new AppError(httpStatus.BAD_REQUEST, "STORE_PICKUP_UNAVAILABLE", { store: store.storeName ?? "" });
  }
  return {
    fee: chosen.total,
    distanceKm: undefined,
    route: snapshotOf(ctx, chosen),
    options: {
      home: home.homeAvailable ? home.total : undefined,
      pickup: pickup.type === "route" ? pickup.total : undefined,
    },
  };
};

export const DeliveryRouteServices = { loadContext, storeTown, customerTown, checkoutRoute, routeOptions, quote };
