import z from "zod";
import { latLngSchema, objectIdSchema } from "../../utils/commonSchemas";
import { GuineaRegion, TownKind } from "./town.interface";

const townFields = {
  name: z.string().trim().min(2).max(60),
  region: z.enum(Object.values(GuineaRegion) as [string, ...string[]]),
  kind: z.enum(Object.values(TownKind) as [string, ...string[]]),
  parentTownId: objectIdSchema.nullable(),
  center: latLngSchema,
  homeDelivery: z.boolean(),
  isActive: z.boolean(),
};

export const createTownZodSchema = z
  .object(townFields)
  .partial({ parentTownId: true, homeDelivery: true, isActive: true })
  .strict();

export const updateTownZodSchema = z.object(townFields).partial().strict();

const coordinate = (min: number, max: number) => z.coerce.number().min(min).max(max);

export const nearestTownZodSchema = z.object({
  query: z.object({ lat: coordinate(-90, 90), lng: coordinate(-180, 180) }),
});
