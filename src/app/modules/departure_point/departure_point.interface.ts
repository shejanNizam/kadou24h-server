import { Document, Types } from "mongoose";
import { IGeoPoint } from "../../interfaces/common.types";

/**
 * Where the cars leave from in a town (client, 2026-12-03): "in Boké, the cars for Conakry
 * leave from …". Internal: shown to the store's rider, the car driver and the team, never to
 * customers. Without `toTownId` it is the town's general departure point.
 */
export interface IDeparturePointInitial {
  townId: Types.ObjectId;
  toTownId?: Types.ObjectId;
  name: string;
  landmark?: string;
  /** Optional: station GPS is not reliable */
  location?: IGeoPoint;
  isActive: boolean;
}

export type IDeparturePoint = IDeparturePointInitial & Document;
