/**
 * Helpers shared by the delivery services (PINs).
 */
import bcrypt from "bcrypt";
import crypto from "crypto";
import { configs } from "../../config";
import { LegType } from "./delivery.interface";

const PIN_FIELDS = ["pickupPin", "handoverPin", "pickupPinHash", "handoverPinHash"] as const;

export type PinField = (typeof PIN_FIELDS)[number];

/** Copy of a delivery without any PIN or PIN hash. */
const withoutPins = <T extends object>(delivery: T): Omit<T, PinField> => {
  const copy = { ...delivery };
  for (const field of PIN_FIELDS) Reflect.deleteProperty(copy, field);
  return copy;
};

/** Generates a random 4-digit PIN (crypto-secure) and its bcrypt hash. */
const generatePinPair = async (): Promise<{ pin: string; hash: string }> => {
  const pin = crypto.randomInt(1000, 10000).toString();
  const saltRounds = Number(configs.bcrypt_salt_round) || 10;
  const hash = await bcrypt.hash(pin, saltRounds);
  return { pin, hash };
};

type Id = { toString(): string } | string;

/**
 * A car driver runs this leg: its two towns, either way (v2 town routes), or for older
 * orders its exact station → station pair. He sees those parcels wherever he is.
 */
const runsLeg = (
  rider: { transitRoutes?: { fromStationId?: Id; toStationId?: Id }[]; carRoutes?: { townA: Id; townB: Id }[] },
  leg: { legType: LegType; fromRefId?: Id; toRefId?: Id; fromTownId?: Id; toTownId?: Id },
) => {
  if (leg.legType !== LegType.line_haul) return false;
  if (leg.fromTownId && leg.toTownId) {
    const pair = [String(leg.fromTownId), String(leg.toTownId)].sort().join("-");
    return (rider.carRoutes ?? []).some((r) => [String(r.townA), String(r.townB)].sort().join("-") === pair);
  }
  return (rider.transitRoutes ?? []).some(
    (r) => String(r.fromStationId) === String(leg.fromRefId) && String(r.toStationId) === String(leg.toRefId),
  );
};

export { PIN_FIELDS, withoutPins, generatePinPair, runsLeg };
