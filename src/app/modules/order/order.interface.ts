import { Document, Types } from "mongoose";
import { IFileRef, IGeoPoint } from "../../interfaces/common.types";

export enum DeliveryType {
  local = "local",
  intercity = "intercity",
  station_pickup = "station_pickup",
  // Delivery to another town v2 (client, 2026-12-03): the server decides per store, each
  // sub-order keeps its `route`. The three above are older orders (and older app versions).
  town_route = "town_route",
}

/** What the customer asked for, once for the whole order (v2) */
export type ReceiveChoice = "home" | "pickup";

/** How a sub-order's parcel reaches the customer, fixed at checkout (v2) */
export interface ISubOrderRoute {
  /** Same town with motos: one moto leg, as always */
  local: boolean;
  receive: "home" | "pickup_point" | "pickup_store";
  /** The towns the parcel goes through, the store's first (customers see these, never stations) */
  towns: { townId: Types.ObjectId; name: string }[];
  steps: {
    kind: "moto" | "car";
    fromTownId: Types.ObjectId;
    toTownId: Types.ObjectId;
    fromName: string;
    toName: string;
    /** GNF: what the partner of this step earns */
    fee: number;
    hours?: number;
  }[];
  total: number;
  estimatedHours?: number;
  /** Where the customer collects the parcel (receive ≠ home) */
  pickupTown?: { townId: Types.ObjectId; name: string };
  /** Longer than 3 steps: collected before the customer's town */
  shortened: boolean;
}

export enum PaymentMethod {
  cod = "cod",
  orange_money = "orange_money",
  mobile_money = "mobile_money",
  card = "card",
}

export enum PaymentStatus {
  unpaid = "unpaid",
  paid = "paid",
  partially_refunded = "partially_refunded",
  refunded = "refunded",
}

export enum OrderStatus {
  active = "active",
  completed = "completed",
  cancelled = "cancelled",
  partially_cancelled = "partially_cancelled",
}

export enum SubOrderStatus {
  // Online payment not confirmed yet: only the customer sees it (stock is reserved);
  // it becomes "new" for the store once paid, or is cancelled after the payment window
  pending_payment = "pending_payment",
  new = "new",
  accepted = "accepted",
  preparing = "preparing",
  ready_for_pickup = "ready_for_pickup",
  in_delivery = "in_delivery",
  delivered = "delivered",
  cancelled = "cancelled",
}

export enum SettlementStatus {
  held = "held",
  // COD delivered: the rider holds the cash; the vendor is paid once the
  // rider's cash settlements cover this sub-order (FIFO)
  awaiting_cod = "awaiting_cod",
  released = "released",
  refunded = "refunded",
  cancelled = "cancelled",
}

export interface IAddressSnapshot {
  fullName: string;
  phone: string;
  city: string;
  commune?: string;
  neighborhood?: string;
  landmark?: string;
  directions?: string;
  location: IGeoPoint;
  placePhoto?: IFileRef;
  /** The town of the address (v2); older snapshots have none */
  townId?: Types.ObjectId;
}

export interface ISubOrderItem {
  _id?: Types.ObjectId;
  productId: Types.ObjectId;
  name: string;
  image?: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  removed: boolean;
}

export interface ISubOrderTimelineEntry {
  _id?: Types.ObjectId;
  status: string;
  /** Text a person wrote (a reason, the store's note). System steps have none: `status` and `params` say it */
  note?: string;
  /** Facts shown with the step, e.g. { leg: 2, place: "Gare de Kindia" } or { by: "customer" } */
  params?: Record<string, string | number>;
  byUserId?: Types.ObjectId;
  at: Date;
}

export interface ISubOrderModification {
  _id?: Types.ObjectId;
  removedItems: {
    productId: Types.ObjectId;
    name: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  oldTotal: number;
  newTotal: number;
  refundAmount: number;
  byUserId: Types.ObjectId;
  at: Date;
}

/** Why Kadou24h cancelled it by itself (the apps word it in the reader's language) */
/** payment_expired: not paid in time · not_accepted: the store did not answer · replaced: a new order replaced it before payment */
export type AutoCancelCode = "payment_expired" | "not_accepted" | "replaced";

export interface ISubOrderCancellation {
  by: "customer" | "vendor" | "admin" | "system";
  /** Set when by = system */
  code?: AutoCancelCode;
  reason: string;
  at: Date;
}

export interface ISubOrderInitial {
  orderId: Types.ObjectId;
  subOrderNumber: string;
  customerId: Types.ObjectId;
  vendorId: Types.ObjectId;
  currentLegId?: Types.ObjectId;
  currentRiderId?: Types.ObjectId;
  items: ISubOrderItem[];
  timeline: ISubOrderTimelineEntry[];
  modifications: ISubOrderModification[];
  subtotal: number;
  deliveryFee: number;
  /** Another city: the fare shared moto → bus → moto, fixed at checkout (client, 2026-11-25) */
  legFees?: { firstMile: number; lineHaul: number; lastMile: number };
  /** v2 (town_route orders): the route and who gets what; the legs are built from it */
  route?: ISubOrderRoute;
  discountShare: number;
  total: number;
  commissionRate: number;
  commissionAmount: number;
  vendorEarning: number;
  status: SubOrderStatus;
  estimatedDeliveryAt?: Date;
  cancellation?: ISubOrderCancellation;
  codAmountToCollect?: number;
  codCollectedBy?: Types.ObjectId;
  codCollectedAt?: Date;
  codRemittedAmount?: number; // part of codAmountToCollect the rider has handed over
  codSettledAt?: Date;
  settlement: SettlementStatus;
  releasedAt?: Date;
  deliveredAt?: Date; // final leg handed over (earnings summary buckets by this)
  /** When the store got it (status new): it must accept within settings.orders.acceptMinutes */
  awaitingSince?: Date;
  /** The "accept it soon" reminder went to the store */
  acceptReminderAt?: Date;
}

export type ISubOrder = ISubOrderInitial & Document;

export interface IOrderInitial {
  orderNumber: string;
  customerId: Types.ObjectId;
  addressSnapshot: IAddressSnapshot;
  deliveryType: DeliveryType;
  destinationStationId?: Types.ObjectId;
  /** v2: "home" or "pickup", asked once (each store part may still be collected, see its route) */
  receive?: ReceiveChoice;
  specialInstructions?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  platformFee: number;
  discount: number;
  total: number;
  couponCode?: string;
  status: OrderStatus;
  placedAt: Date;
  /** Online orders: pay before this, or the order is cancelled and the stock released. */
  paymentDueAt?: Date;
  /**
   * Cash on delivery (client, 2026-10-23): the service fee, tax and delivery fees are paid
   * online first, so Kadou24h and the riders are covered; the riders collect only the
   * products in cash. Absent on older COD orders (everything was paid in cash).
   */
  upfrontAmount?: number;
  /** The customer deleted it from their history: hidden for them only, kept for everyone else */
  hiddenByCustomerAt?: Date;
  /** COD: when those fees were paid (the order then reached the stores) */
  feesPaidAt?: Date;
  /**
   * Where the items came from (client, 2026-12-02): "cart" → they stay in the cart until the
   * payment is confirmed, then leave it; "direct" → the cart is not touched. Absent on older
   * orders (the cart was emptied at checkout, so an expired one puts the items back).
   */
  cartSource?: "cart" | "direct";
}

export type IOrder = IOrderInitial & Document;

export interface ICheckoutItemInput {
  productId: string;
  qty: number;
}

// Address typed in at checkout (location as { lat, lng }, like every API input)
export interface IAddressSnapshotInput extends Omit<IAddressSnapshot, "location" | "townId"> {
  location: { lat: number; lng: number };
  townId?: string;
}

export interface ICheckoutSummaryInput {
  items?: ICheckoutItemInput[];
  addressId?: string;
  addressSnapshot?: IAddressSnapshotInput;
  /** Older app versions only; without it (v2) the server decides per store from the towns */
  deliveryType?: DeliveryType;
  destinationStationId?: string;
  /** v2: to the door when possible, or collected */
  receive?: ReceiveChoice;
  specialInstructions?: string;
  paymentMethod: PaymentMethod;
  /** Promo code typed at checkout */
  couponCode?: string;
}

export interface IPlaceOrderInput extends ICheckoutSummaryInput {
  // same structure, used to convert preview into actual order
}
