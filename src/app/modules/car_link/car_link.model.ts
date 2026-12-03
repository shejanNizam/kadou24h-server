import { model, Schema } from "mongoose";
import { ICarLink } from "./car_link.interface";

const carLinkSchema = new Schema<ICarLink>(
  {
    townA: { type: Schema.Types.ObjectId, ref: "Town", required: true },
    townB: { type: Schema.Types.ObjectId, ref: "Town", required: true },
    price: { type: Number, required: true, min: 0 },
    estimatedHours: { type: Number, min: 0 },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);

carLinkSchema.index({ townA: 1, townB: 1 }, { unique: true });
carLinkSchema.index({ townB: 1 });
carLinkSchema.index({ isActive: 1 });

export const CarLink = model<ICarLink>("CarLink", carLinkSchema);
