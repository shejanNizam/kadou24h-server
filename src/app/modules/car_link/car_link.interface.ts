import { Document, Types } from "mongoose";

/**
 * A direct car between two towns (client, 2026-12-03). One price for the car, the same in both
 * directions; the price of a route is the sum of its links (plus the motos at the ends).
 * Stored with townA < townB so a pair exists once.
 */
export interface ICarLinkInitial {
  townA: Types.ObjectId;
  townB: Types.ObjectId;
  /** GNF, the car only */
  price: number;
  estimatedHours?: number;
  isActive: boolean;
  updatedBy?: Types.ObjectId;
}

export type ICarLink = ICarLinkInitial & Document;
