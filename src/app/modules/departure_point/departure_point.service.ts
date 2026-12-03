import httpStatus from "http-status";
import AppError from "../../errorHelpers/AppError";
import { ILatLng } from "../../interfaces/common.types";
import { fromGeoPoint, toGeoPoint } from "../../utils/commonSchemas";
import { AuditLogServices } from "../audit_log/audit_log.service";
import { Town } from "../town/town.model";
import { IDeparturePoint, IDeparturePointInitial } from "./departure_point.interface";
import { DeparturePoint } from "./departure_point.model";

type PointInput = Omit<Partial<IDeparturePointInitial>, "townId" | "toTownId" | "location"> & {
  townId?: string;
  toTownId?: string | null;
  location?: ILatLng | null;
};

const present = (point: IDeparturePoint | Record<string, unknown>) => {
  const obj = ("toObject" in point && typeof point.toObject === "function" ? point.toObject() : point) as Record<string, unknown>;
  return { ...obj, location: fromGeoPoint(obj.location as IDeparturePointInitial["location"]) };
};

/** Admin list, towns filled in; `townId` keeps the points of one town. */
const getDeparturePoints = async (query: { townId?: string }) => {
  const filter = query.townId ? { townId: query.townId } : {};
  const points = await DeparturePoint.find(filter)
    .populate("townId", "name region")
    .populate("toTownId", "name region")
    .sort({ createdAt: -1 })
    .lean();
  return points.map(present);
};

const checkTowns = async (townId: string, toTownId?: string | null) => {
  if (toTownId && toTownId === townId) throw new AppError(httpStatus.BAD_REQUEST, "DEPARTURE_POINT_SAME_TOWN");
  const ids = toTownId ? [townId, toTownId] : [townId];
  if ((await Town.countDocuments({ _id: { $in: ids } })) !== ids.length) throw new AppError(httpStatus.NOT_FOUND, "TOWN_NOT_FOUND");
};

const createDeparturePoint = async (payload: PointInput, actorId: string) => {
  await checkTowns(payload.townId as string, payload.toTownId);
  const point = await DeparturePoint.create({
    ...payload,
    toTownId: payload.toTownId ?? undefined,
    location: payload.location ? toGeoPoint(payload.location) : undefined,
  });
  await AuditLogServices.record({
    actorId,
    action: "departure_point.create",
    targetType: "departure_point",
    targetId: String(point._id),
    after: { townId: payload.townId, toTownId: payload.toTownId, name: point.name },
  });
  return present(point);
};

const updateDeparturePoint = async (id: string, payload: PointInput, actorId: string) => {
  const point = await DeparturePoint.findById(id);
  if (!point) throw new AppError(httpStatus.NOT_FOUND, "DEPARTURE_POINT_NOT_FOUND");

  const { townId, toTownId, location, ...rest } = payload;
  const nextTown = townId ?? String(point.townId);
  const nextTo = toTownId === undefined ? (point.toTownId ? String(point.toTownId) : undefined) : toTownId;
  if (townId !== undefined || toTownId !== undefined) await checkTowns(nextTown, nextTo);

  point.set(rest);
  if (townId) point.set({ townId });
  // null = any destination / no GPS
  if (toTownId !== undefined) point.set({ toTownId: toTownId ?? undefined });
  if (location !== undefined) point.set({ location: location ? toGeoPoint(location) : undefined });
  await point.save();

  await AuditLogServices.record({
    actorId,
    action: "departure_point.update",
    targetType: "departure_point",
    targetId: id,
    after: payload as Record<string, unknown>,
  });
  return present(point);
};

const deleteDeparturePoint = async (id: string, actorId: string) => {
  const point = await DeparturePoint.findByIdAndDelete(id);
  if (!point) throw new AppError(httpStatus.NOT_FOUND, "DEPARTURE_POINT_NOT_FOUND");
  await AuditLogServices.record({
    actorId,
    action: "departure_point.delete",
    targetType: "departure_point",
    targetId: id,
    before: { townId: String(point.townId), name: point.name },
  });
  return null;
};

/**
 * Where the car from `townId` to `toTownId` leaves: the point for that destination, else the
 * town's general point. Used when the delivery legs are built (never shown to customers).
 */
const departurePointFor = async (townId: string, toTownId: string) => {
  const points = await DeparturePoint.find({ townId, isActive: true, $or: [{ toTownId }, { toTownId: { $exists: false } }] }).lean();
  return points.find((p) => String(p.toTownId) === toTownId) ?? points.find((p) => !p.toTownId) ?? null;
};

export const DeparturePointServices = {
  getDeparturePoints,
  createDeparturePoint,
  updateDeparturePoint,
  deleteDeparturePoint,
  departurePointFor,
};
