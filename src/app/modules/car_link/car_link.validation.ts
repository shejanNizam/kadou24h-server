import z from "zod";
import { objectIdSchema } from "../../utils/commonSchemas";

const linkFields = {
  townA: objectIdSchema,
  townB: objectIdSchema,
  price: z.number().int({ message: "WHOLE_NUMBER" }).min(1000, { message: "NUMBER_TOO_LOW" }).max(10_000_000, { message: "NUMBER_TOO_HIGH" }),
  estimatedHours: z.number().min(0.5, { message: "NUMBER_TOO_LOW" }).max(120, { message: "NUMBER_TOO_HIGH" }).nullable(),
  isActive: z.boolean(),
};

export const createCarLinkZodSchema = z.object(linkFields).partial({ estimatedHours: true, isActive: true }).strict();

// The two towns of a link don't change: delete it and add the right one
export const updateCarLinkZodSchema = z.object(linkFields).omit({ townA: true, townB: true }).partial().strict();
