import { Document, Types } from "mongoose";
import { IGeoPoint } from "../../interfaces/common.types";

// The 8 regions of Guinea (Conakry is one of them)
export enum GuineaRegion {
  conakry = "Conakry",
  boke = "Boké",
  kindia = "Kindia",
  mamou = "Mamou",
  labe = "Labé",
  faranah = "Faranah",
  kankan = "Kankan",
  nzerekore = "N'Zérékoré",
}

export enum TownKind {
  region_capital = "region_capital",
  prefecture = "prefecture",
  sub_prefecture = "sub_prefecture",
}

/**
 * A town the delivery network knows (client, 2026-12-03): the 8 regional capitals and the
 * 33 prefectures at the start, sub-prefectures later. Stores and addresses point to one, and
 * delivery to another town is decided from the two towns. Customers only ever see town names.
 */
export interface ITownInitial {
  name: string;
  /** name without accents or punctuation, lower case: finds "Labe" for "Labé", blocks duplicates */
  nameKey: string;
  region: GuineaRegion;
  kind: TownKind;
  /** A sub-prefecture's prefecture */
  parentTownId?: Types.ObjectId;
  /**
   * Rough centre. Not a station: only used to measure the home delivery distance and to
   * suggest the town of a map pin, so it does not need to be exact.
   */
  center: IGeoPoint;
  /** Motos deliver to the door here (at the start: the regional capitals) */
  homeDelivery: boolean;
  isActive: boolean;
}

export type ITown = ITownInitial & Document;
