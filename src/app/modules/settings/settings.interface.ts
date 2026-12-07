import { Document, Types } from "mongoose";
import { IAvatar } from "../user/user.interface";

export enum PayoutMethodType {
  orange_money = "orange_money",
  mobile_money = "mobile_money",
  bank = "bank",
}

export interface IWithdrawalFee {
  method: PayoutMethodType;
  type: "fixed" | "percent";
  value: number;
}

// All amounts are whole GNF.
export interface ISettingsInitial {
  platformName: string;
  supportEmail?: string;
  contactNumber?: string;
  whatsappSupportNumber?: string;
  defaultCurrency: string;
  logo?: IAvatar;

  commission: { rate: number; min: number }; // vendor pays max(rate% of subtotal, min)
  platformFee: number; // customer pays per order
  taxRate: number; // percent
  withdrawalFees: IWithdrawalFee[];
  riderCashLimitDefault: number; // max COD cash a rider may hold
  escrowReleaseHours: number; // wait after delivery before vendor money is withdrawable

  pricing: {
    jobPublishFee: number;
    cvUnlockFee: number;
    spontaneousApplicationFee: number;
  };

  orders: {
    // A store that doesn't accept a new order in time loses it: cancelled, the customer told (client, 2026-11-21)
    acceptMinutes: number;
    // An online order not paid this many minutes after it was placed is cancelled (client, 2026-12-07)
    paymentMinutes: number;
  };

  // Delivery to another city (client, 2026-11-25): the route fare is shared between the moto
  // to the departure station, the bus, and the moto from the arrival station to the door
  intercity: {
    firstMileFee: number; // GNF, the moto from the store to the departure station
    lastMileFee: number; // GNF, the moto from the arrival station to the customer
    // The delivery address must be this close to the arrival station (else the parcel goes wrong)
    maxAddressKm: number;
    // Delivery to another town v2 (client, 2026-12-03): motos bring parcels to the door only
    // this close to the centre of a town with motos; further, the customer collects
    homeDeliveryKm: number;
    // A parcel waiting to be collected this many days: the customer is reminded, the team sees it
    pickupReminderDays: number;
  };

  // Moto-taxi (A → B): Kadou24h suggests the price, riders may ask more, paid in cash to the rider
  rides: {
    enabled: boolean;
    baseFare: number; // GNF at pickup
    perKm: number; // GNF per road km
    minFare: number; // GNF, shortest rides
    // Client 2026-11-21: riders may ask up to this % above the suggested price (rain, night, bad road)
    maxRaisePercent: number;
    // Client 2026-11-21: only riders this close to the pickup get the request
    searchRadiusKm: number;
    // Client 2026-10-23: free at first, later a monthly subscription for moto riders (never a commission)
    subscriptionRequired: boolean;
    trialDays: number; // free days each rider gets once the subscription is required
  };

  // Chat messages older than this are deleted (client, 2026-11-22); open disputes, refunds,
  // reports and orders still going keep their messages
  chat: {
    retentionDays: number;
  };

  // Help assistant (AI, 2026-11-28): answers questions about Kadou24h and hands over to the team
  assistant: {
    enabled: boolean;
    dailyLimitPerUser: number; // questions per person per day
    dailyLimitTotal: number; // AI uses for the whole platform per day (cost guard)
    cvDailyLimitPerUser: number; // CV presentations written by AI per person per day (0 = off)
    // What the Kadou24h team wants the assistant to know (FAQ, opening hours, promotions…)
    knowledge: string;
  };

  moderation: {
    restrictAfter: number; // violations before chat is restricted
    suspendAfter: number; // violations before the account is suspended
    restrictHours: number;
  };

  emailToggles: {
    orderConfirmation: boolean;
    paymentVerification: boolean;
    invoice: boolean;
    disputeUpdates: boolean;
  };

  updatedBy?: Types.ObjectId;
}

export type ISettings = ISettingsInitial & Document;
