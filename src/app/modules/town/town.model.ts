import { model, Schema } from "mongoose";
import { geoPointSchema } from "../../utils/commonSchemas";
import { GuineaRegion, ITown, TownKind } from "./town.interface";

const townSchema = new Schema<ITown>(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    region: { type: String, enum: Object.values(GuineaRegion), required: true },
    kind: { type: String, enum: Object.values(TownKind), required: true },
    parentTownId: { type: Schema.Types.ObjectId, ref: "Town" },
    center: { type: geoPointSchema, required: true },
    homeDelivery: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

// Two towns of the same region can't share a name; the same name in two regions can
townSchema.index({ region: 1, nameKey: 1 }, { unique: true });
townSchema.index({ isActive: 1, name: 1 });
townSchema.index({ center: "2dsphere" });

export const Town = model<ITown>("Town", townSchema);
