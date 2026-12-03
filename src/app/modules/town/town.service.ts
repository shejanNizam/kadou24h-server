import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errorHelpers/AppError";
import { ILatLng } from "../../interfaces/common.types";
import { fromGeoPoint, toGeoPoint } from "../../utils/commonSchemas";
import { AuditLogServices } from "../audit_log/audit_log.service";
import { calculateDistanceKm } from "../delivery_rate/delivery_rate.service";
import { GuineaRegion, ITown, ITownInitial, TownKind } from "./town.interface";
import { Town } from "./town.model";
import { REFERENCE_TOWNS } from "./town.reference";
import { townKey } from "./town.utils";

type TownInput = Partial<Omit<ITownInitial, "center" | "nameKey" | "parentTownId">> & {
  center?: ILatLng;
  parentTownId?: string | null;
};

const present = (town: ITown | ITownInitial) => {
  const obj = ("toObject" in town ? town.toObject() : town) as ITownInitial & { _id: Types.ObjectId };
  // nameKey is for searching only
  return { ...obj, nameKey: undefined, center: fromGeoPoint(obj.center) };
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "");

/** Customers, stores and the dashboard pickers: active towns, by region then name. */
const getTowns = async (query: Record<string, string>, includeInactive = false) => {
  const filter: Record<string, unknown> = includeInactive ? {} : { isActive: true };
  if (query.region) filter.region = query.region;
  if (query.kind) filter.kind = query.kind;
  if (query.search) filter.nameKey = new RegExp(escape(townKey(query.search)));
  const towns = await Town.find(filter).sort({ region: 1, kind: 1, name: 1 }).lean();
  return towns.map(present);
};

/** The town a map pin is most likely in: suggests the town of a new address or store. */
const nearestTown = async ({ lat, lng }: ILatLng) => {
  const town = await Town.findOne({
    isActive: true,
    center: { $near: { $geometry: { type: "Point", coordinates: [lng, lat] } } },
  });
  if (!town) return null;
  const distanceKm = calculateDistanceKm([lng, lat], town.center.coordinates as [number, number]);
  return { ...present(town), distanceKm: Math.round(distanceKm * 10) / 10 };
};

/**
 * The active town whose centre is nearest to a point, if within `maxKm`: the town of an
 * address or store saved before the town list (prefectures are far apart, so it is reliable).
 */
const townNear = async ([lng, lat]: [number, number], maxKm: number) =>
  Town.findOne({
    isActive: true,
    center: { $near: { $geometry: { type: "Point", coordinates: [lng, lat] }, $maxDistance: maxKm * 1000 } },
  });

/** A sub-prefecture belongs to a prefecture (or capital) of its own region. */
const checkParent = async (kind?: string, region?: string, parentTownId?: string | null) => {
  if (kind !== TownKind.sub_prefecture) return undefined;
  if (!parentTownId) throw new AppError(httpStatus.BAD_REQUEST, "TOWN_PARENT_INVALID");
  const parent = await Town.findById(parentTownId);
  if (!parent || parent.kind === TownKind.sub_prefecture || parent.region !== region) {
    throw new AppError(httpStatus.BAD_REQUEST, "TOWN_PARENT_INVALID");
  }
  return parent._id;
};

const saveTown = async (town: ITown) => {
  try {
    await town.save();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AppError(httpStatus.CONFLICT, "TOWN_NAME_TAKEN", { name: town.name });
    throw error;
  }
};

const createTown = async (payload: TownInput, actorId: string) => {
  const parentTownId = await checkParent(payload.kind, payload.region, payload.parentTownId);
  const town = new Town({
    ...payload,
    nameKey: townKey(payload.name as string),
    center: toGeoPoint(payload.center as ILatLng),
    parentTownId,
  });
  await saveTown(town);
  await AuditLogServices.record({
    actorId,
    action: "town.create",
    targetType: "town",
    targetId: String(town._id),
    after: { name: town.name, region: town.region, kind: town.kind },
  });
  return present(town);
};

const updateTown = async (id: string, payload: TownInput, actorId: string) => {
  const town = await Town.findById(id);
  if (!town) throw new AppError(httpStatus.NOT_FOUND, "TOWN_NOT_FOUND");

  const { center, parentTownId, name, ...rest } = payload;
  town.set(rest);
  if (name) town.set({ name, nameKey: townKey(name) });
  if (center) town.center = toGeoPoint(center);
  town.parentTownId = await checkParent(town.kind, town.region, parentTownId === undefined ? town.parentTownId?.toString() : parentTownId);

  await saveTown(town);
  await AuditLogServices.record({
    actorId,
    action: "town.update",
    targetType: "town",
    targetId: id,
    after: payload as Record<string, unknown>,
  });
  return present(town);
};

/**
 * Adds the reference regions + prefectures that are not there yet. Towns already in the list
 * (even edited or switched off by the team) are left as they are, so importing twice is safe.
 */
const importReference = async (actorId: string) => {
  const existing = await Town.find({}, { region: 1, nameKey: 1 }).lean();
  const known = new Set(existing.map((t) => `${t.region}|${t.nameKey}`));
  const missing = REFERENCE_TOWNS.filter((t) => !known.has(`${t.region}|${townKey(t.name)}`));

  if (missing.length) {
    await Town.insertMany(
      missing.map((t) => ({
        name: t.name,
        nameKey: townKey(t.name),
        region: t.region,
        kind: t.kind,
        center: toGeoPoint({ lat: t.lat, lng: t.lng }),
        // Motos deliver to the door in the regional capitals at the start (client, 2026-12-03)
        homeDelivery: t.kind === TownKind.region_capital,
        isActive: true,
      })),
    );
  }
  await AuditLogServices.record({
    actorId,
    action: "town.import",
    targetType: "town",
    targetId: "reference",
    after: { added: missing.length },
  });
  return { added: missing.length, skipped: REFERENCE_TOWNS.length - missing.length };
};

/** An active town, or a clear error (a town switched off can't take new addresses or stores). */
const resolveTown = async (townId: string) => {
  const town = await Town.findOne({ _id: townId, isActive: true });
  if (!town) throw new AppError(httpStatus.BAD_REQUEST, "TOWN_UNAVAILABLE");
  return town;
};

/**
 * The town for an address or store. With a townId (app picker): that town, and its name and
 * region become the address's city and region. Without (older app versions, typed city): the
 * town with that name if there is exactly one, else nothing (the city text stays as typed).
 */
const townFields = async (input: { townId?: string; city?: string; region?: string }) => {
  if (input.townId) {
    const town = await resolveTown(input.townId);
    return { townId: town._id as Types.ObjectId, city: town.name, region: town.region as string };
  }
  if (!input.city) return {};
  const filter: Record<string, unknown> = { isActive: true, nameKey: townKey(input.city) };
  if (input.region && Object.values(GuineaRegion).includes(input.region as GuineaRegion)) filter.region = input.region;
  const matches = await Town.find(filter).limit(2);
  return matches.length === 1 ? { townId: matches[0]._id as Types.ObjectId } : {};
};

export const TownServices = {
  getTowns,
  nearestTown,
  createTown,
  updateTown,
  importReference,
  resolveTown,
  townFields,
  townNear,
};
