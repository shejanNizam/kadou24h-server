import { Document, Types } from "mongoose";
import { IFileRef, IGeoPoint } from "../../interfaces/common.types";

export enum LegType {
  local = "local",
  first_mile = "first_mile",
  line_haul = "line_haul",
  last_mile = "last_mile",
}

export enum DeliveryStatus {
  pending_assignment = "pending_assignment",
  assigned = "assigned",
  accepted = "accepted",
  declined = "declined",
  going_to_pickup = "going_to_pickup",
  picked_up = "picked_up",
  in_transit = "in_transit",
  delivered = "delivered",
  cancelled = "cancelled",
}

export enum EndpointKind {
  vendor = "vendor",
  station = "station",
  customer = "customer",
}

export interface ICarPoint {
  otherTown: string;
  /** Where the cars from otherTown arrive (else: where they leave for it) */
  arriving?: boolean;
  /** No departure point in that town yet: the leg uses the town centre */
  unset?: boolean;
  /** A point with its name and description but no GPS yet: the leg uses the town centre */
  noGps?: boolean;
}

export interface IDeliveryInitial {
  subOrderId: Types.ObjectId;
  orderId: Types.ObjectId;
  legNumber: number;
  legType: LegType;
  riderId?: Types.ObjectId;
  assignedBy?: Types.ObjectId;
  fromKind: EndpointKind;
  fromRefId: Types.ObjectId;
  fromName: string;
  fromLocation: IGeoPoint;
  fromAddressText?: string;
  fromPhone?: string;
  toKind: EndpointKind;
  toRefId?: Types.ObjectId;
  toName: string;
  toLocation: IGeoPoint;
  toAddressText?: string;
  toPhone?: string;
  status: DeliveryStatus;
  fee: number; // GNF — 100% to partner
  pickupPin: string;
  pickupPinHash: string;
  handoverPin: string;
  handoverPinHash: string;
  pinAttempts: number;
  pinLockedUntil?: Date;
  collectsCash: boolean;
  proofPhoto?: IFileRef;
  declineReason?: string;
  // Open dispatch (client, 2026-10-23): nearby riders see the leg, the first to accept takes it
  offerOpenedAt?: Date; // visible to riders since
  offerRadiusKm?: number; // how far the offer has reached so far
  offerNotified?: Types.ObjectId[]; // riders already told (RiderProfile ids)
  offerSkippedBy?: Types.ObjectId[]; // riders who passed or declined: not shown again
  noRiderAlertedAt?: Date; // store + Kadou24h told that nobody took it
  reservedUntil?: Date; // a rider picked by the store must accept before this
  assignedAt?: Date;
  acceptedAt?: Date;
  pickedUpAt?: Date;
  deliveredAt?: Date;
  feePaidAt?: Date; // the rider got `fee`: at the station handover, or with the final leg
  /** v2 (town route) legs: the towns of the step. Car drivers see their parcels by town */
  fromTownId?: Types.ObjectId;
  toTownId?: Types.ObjectId;
  fromTownName?: string;
  toTownName?: string;
  /** v2: an end at a departure point: the town its cars link to, and `unset` when the admin hasn't placed one there yet (town centre) */
  fromPoint?: ICarPoint;
  toPoint?: ICarPoint;
  /** v2 car leg: the driver tapped "Arrivé à {town}" (the next moto / car can come, the customer is told) */
  arrivedAt?: Date;
  /** Collected by the customer: not collected after settings.intercity.pickupReminderDays → reminded once */
  pickupReminderAt?: Date;
}

export type IDelivery = IDeliveryInitial & Document;

export interface IAvailableRider {
  _id: string;
  userId: string;
  name: string;
  avatar?: string;
  partnerType: string;
  vehicleType: string;
  vehicleBrand?: string;
  plateNumber?: string;
  isLinked: boolean;
  servesRoute?: boolean; // bus leg: the driver runs this station → station route
  ratingAvg: number;
  totalDeliveries: number;
  activeDeliveryCount: number;
  distanceKm?: number;
  currentLocation?: [number, number];
}
