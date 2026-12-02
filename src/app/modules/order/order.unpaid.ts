/**
 * Orders waiting for their online payment, and the cart (client, 2026-12-02: "if the customer
 * leaves the payment screen, the cart must not empty").
 *
 * - Placing an order no longer empties the cart: the items leave the cart only once the
 *   payment is confirmed (removePaidItemsFromCart).
 * - Meanwhile the order waits in "My orders" with "Pay now", and its stock stays reserved.
 *   That reservation is the customer's own: the cart and a new checkout count it as available
 *   (reservedByCustomer), so the customer never sees their own items "out of stock".
 * - Placing a new order from the cart replaces the waiting one (cancelUnpaidOrders): it is
 *   cancelled, its stock and promo code released, and hidden from the customer's list. No
 *   double orders. Only orders placed from the cart do this: a direct order ("items" in the
 *   request) leaves the cart and the waiting cart order alone.
 */
import { Types } from "mongoose";
import { Cart } from "../cart/cart.model";
import { PaymentPurpose, PaymentStatus as PaymentRecordStatus } from "../payment/payment.interface";
import { Payment } from "../payment/payment.model";
import { ISubOrderItem, OrderStatus, PaymentStatus, SubOrderStatus } from "./order.interface";
import { Order } from "./order.model";
import { cancelSubOrder, syncOrderStatus } from "./order.utils";
import { SubOrder } from "./sub_order.model";

/** This customer's orders placed from the cart, still waiting for their online payment */
const waitingFilter = (customerId: string | Types.ObjectId, now = new Date()) => ({
  customerId: new Types.ObjectId(String(customerId)),
  cartSource: "cart" as const,
  status: OrderStatus.active,
  paymentStatus: PaymentStatus.unpaid,
  // Cash on delivery: once the fees are paid, the order is no longer waiting
  feesPaidAt: { $exists: false },
  paymentDueAt: { $gt: now },
});

/** The latest order waiting for payment (the cart shows it with "Pay now"), or null */
export const findWaitingOrder = async (customerId: string) => {
  const order = await Order.findOne({ ...waitingFilter(customerId), hiddenByCustomerAt: { $exists: false } })
    .sort({ placedAt: -1 })
    .select("orderNumber total upfrontAmount paymentDueAt")
    .lean();
  if (!order) return null;
  return {
    _id: String(order._id),
    orderNumber: order.orderNumber,
    // Cash on delivery: only the fees are paid online
    amountToPay: order.upfrontAmount ?? order.total,
    paymentDueAt: order.paymentDueAt,
  };
};

/** Stock this customer's waiting cart orders hold, per product: theirs to use again */
export const reservedByCustomer = async (customerId: string): Promise<Map<string, number>> => {
  const reserved = new Map<string, number>();
  const orderIds = await Order.distinct("_id", waitingFilter(customerId));
  if (!orderIds.length) return reserved;
  const parts = await SubOrder.find({ orderId: { $in: orderIds }, status: SubOrderStatus.pending_payment })
    .select("items")
    .lean();
  for (const part of parts) {
    for (const item of part.items) {
      if (item.removed) continue;
      const id = String(item.productId);
      reserved.set(id, (reserved.get(id) ?? 0) + item.qty);
    }
  }
  return reserved;
};

/**
 * A new order replaces the ones still waiting for payment: cancelled (stock and promo code
 * released), hidden from the customer's list, nobody notified (the store never saw them).
 * An order whose payment already succeeded is left alone (its confirmation finishes it).
 */
export const cancelUnpaidOrders = async (customerId: string) => {
  const waiting = await Order.find(waitingFilter(customerId)).select("_id orderNumber");
  for (const order of waiting) {
    const paid = await Payment.exists({
      purpose: PaymentPurpose.order,
      refId: { $in: [order._id, String(order._id)] },
      status: PaymentRecordStatus.success,
    });
    if (paid) continue;

    const parts = await SubOrder.find({ orderId: order._id, status: SubOrderStatus.pending_payment }).select("_id");
    for (const part of parts) {
      try {
        await cancelSubOrder({
          filter: { _id: part._id },
          allowedFrom: [SubOrderStatus.pending_payment],
          by: "system",
          reason: "Replaced by a new order before payment",
          code: "replaced",
          actorUserId: customerId,
          syncParent: false,
          notify: false,
        });
      } catch {
        // Paid at this very moment: the payment wins
      }
    }
    await syncOrderStatus(order._id);
    // Out of the customer's list (the new order takes its place); the team still sees it
    await Order.updateOne({ _id: order._id, status: OrderStatus.cancelled }, { $set: { hiddenByCustomerAt: new Date() } });
  }
};

/**
 * The payment of an order placed from the cart is confirmed: its items leave the cart
 * (quantities taken off; a line added again meanwhile keeps the extra).
 */
export const removePaidItemsFromCart = async (customerId: Types.ObjectId, items: ISubOrderItem[]) => {
  const cart = await Cart.findOne({ userId: customerId });
  if (!cart || !items.length) return;
  for (const item of items) {
    if (item.removed) continue;
    const line = cart.items.find((i) => String(i.productId) === String(item.productId));
    if (line) line.qty -= item.qty;
  }
  cart.items = cart.items.filter((i) => i.qty > 0) as typeof cart.items;
  await cart.save();
};
