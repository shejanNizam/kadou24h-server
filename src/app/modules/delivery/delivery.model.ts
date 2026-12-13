import { Schema, model } from "mongoose";
import { fileRefSchema, geoPointSchema } from "../../utils/commonSchemas";
import {
  DeliveryStatus,
  EndpointKind,
  ICarPoint,
  IDelivery,
  LegType,
} from "./delivery.interface";

/** A departure point end (town routes): the town its cars link to; unset = no point yet, noGps = point without its position */
const carPointSchema = new Schema<ICarPoint>(
  {
    otherTown: { type: String, trim: true, required: true },
    arriving: { type: Boolean },
    unset: { type: Boolean },
    noGps: { type: Boolean },
  },
  { _id: false },
);

const deliverySchema = new Schema<IDelivery>(
  {
    subOrderId: {
      type: Schema.Types.ObjectId,
      ref: "sub_orders",
      required: true,
      index: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "orders",
      required: true,
      index: true,
    },
    legNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
    },
    legType: {
      type: String,
      enum: Object.values(LegType),
      required: true,
    },
    riderId: {
      type: Schema.Types.ObjectId,
      ref: "RiderProfile",
      index: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    fromKind: {
      type: String,
      enum: Object.values(EndpointKind),
      required: true,
    },
    fromRefId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    fromName: {
      type: String,
      required: true,
      trim: true,
    },
    fromLocation: {
      type: geoPointSchema,
      required: true,
    },
    fromAddressText: {
      type: String,
      trim: true,
    },
    fromPhone: {
      type: String,
      trim: true,
    },
    toKind: {
      type: String,
      enum: Object.values(EndpointKind),
      required: true,
    },
    toRefId: {
      type: Schema.Types.ObjectId,
    },
    toName: {
      type: String,
      required: true,
      trim: true,
    },
    toLocation: {
      type: geoPointSchema,
      required: true,
    },
    toAddressText: {
      type: String,
      trim: true,
    },
    toPhone: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(DeliveryStatus),
      default: DeliveryStatus.pending_assignment,
      index: true,
    },
    fee: {
      type: Number,
      required: true,
      min: 0,
    },
    pickupPin: {
      type: String,
      required: true,
      select: false,
    },
    pickupPinHash: {
      type: String,
      required: true,
      select: false,
    },
    handoverPin: {
      type: String,
      required: true,
      select: false,
    },
    handoverPinHash: {
      type: String,
      required: true,
      select: false,
    },
    pinAttempts: {
      type: Number,
      default: 0,
    },
    pinLockedUntil: {
      type: Date,
    },
    collectsCash: {
      type: Boolean,
      default: false,
    },
    proofPhoto: {
      type: fileRefSchema,
    },
    declineReason: {
      type: String,
      trim: true,
    },
    offerOpenedAt: { type: Date },
    offerRadiusKm: { type: Number },
    offerNotified: { type: [Schema.Types.ObjectId], default: undefined, select: false },
    offerSkippedBy: { type: [Schema.Types.ObjectId], default: undefined, select: false },
    noRiderAlertedAt: { type: Date },
    reservedUntil: { type: Date },
    assignedAt: {
      type: Date,
    },
    acceptedAt: {
      type: Date,
    },
    pickedUpAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    feePaidAt: {
      type: Date,
    },
    fromTownId: { type: Schema.Types.ObjectId, ref: "towns" },
    toTownId: { type: Schema.Types.ObjectId, ref: "towns" },
    fromTownName: { type: String, trim: true },
    toTownName: { type: String, trim: true },
    fromPoint: { type: carPointSchema, default: undefined },
    toPoint: { type: carPointSchema, default: undefined },
    arrivedAt: { type: Date },
    pickupReminderAt: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

deliverySchema.index({ subOrderId: 1, legNumber: 1 });
deliverySchema.index({ riderId: 1, status: 1 });
deliverySchema.index({ status: 1, createdAt: -1 });
// Open offers (rider list) and the dispatch sweep
deliverySchema.index({ status: 1, offerOpenedAt: 1 });
// "Arrivé à {town}" (a driver's parcels for a town) and the parcels waiting to be collected
deliverySchema.index({ riderId: 1, toTownId: 1, status: 1 });
deliverySchema.index({ arrivedAt: 1, status: 1 }, { partialFilterExpression: { arrivedAt: { $exists: true } } });

export const Delivery = model<IDelivery>("deliveries", deliverySchema);
