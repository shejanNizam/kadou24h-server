import { model, Schema } from "mongoose";
import { geoPointSchema } from "../../utils/commonSchemas";
import { IDeparturePoint } from "./departure_point.interface";

const departurePointSchema = new Schema<IDeparturePoint>(
  {
    townId: { type: Schema.Types.ObjectId, ref: "Town", required: true },
    toTownId: { type: Schema.Types.ObjectId, ref: "Town" },
    name: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true },
    location: { type: geoPointSchema },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

departurePointSchema.index({ townId: 1, toTownId: 1, isActive: 1 });

export const DeparturePoint = model<IDeparturePoint>("DeparturePoint", departurePointSchema);
