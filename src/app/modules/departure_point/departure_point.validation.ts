import z from "zod";
import { latLngSchema, objectIdSchema } from "../../utils/commonSchemas";

const pointFields = {
  townId: objectIdSchema,
  toTownId: objectIdSchema.nullable(),
  name: z.string().trim().min(2).max(80),
  landmark: z.string().trim().max(200),
  location: latLngSchema.nullable(),
  isActive: z.boolean(),
};

export const createDeparturePointZodSchema = z
  .object(pointFields)
  .partial({ toTownId: true, landmark: true, location: true, isActive: true })
  .strict();

export const updateDeparturePointZodSchema = z.object(pointFields).partial().strict();
