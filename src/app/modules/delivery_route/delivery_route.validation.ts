import z from "zod";
import { objectIdSchema } from "../../utils/commonSchemas";

export const deliveryQuoteZodSchema = z.object({
  query: z
    .object({
      vendorId: objectIdSchema.optional(),
      fromTownId: objectIdSchema.optional(),
      townId: objectIdSchema,
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
    })
    .refine((q) => q.vendorId || q.fromTownId, { message: "QUOTE_FROM_REQUIRED", path: ["vendorId"] })
    .refine((q) => (q.lat === undefined) === (q.lng === undefined), { message: "LAT_LNG_TOGETHER", path: ["lat"] }),
});
