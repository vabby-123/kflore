"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { requireStaff } from "./guard";
import { logAudit } from "./audit";
import { awardPointsForOrder } from "@/lib/rewards-server";
import { sendPartialPaymentEmail, sendPaymentConfirmedEmail } from "@/lib/email/order-emails";

type OrderStatusValue = "NEW" | "CONTACTED" | "CONFIRMED" | "COMPLETED" | "CANCELLED";

/** Updates fulfillment status only; payment status changes through markOrderPaidManually. */
export async function updateOrderFulfillmentStatus(id: string, status: OrderStatusValue) {
  await requireStaff();
  await db.update(orders).set({ status, updatedAt: new Date() }).where(eq(orders.id, id));
  await logAudit("update-status", "order", id, status);
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/deliveries");
}

/**
 * QR codes and bank transfer have no gateway to confirm them automatically, so the admin checks
 * their own banking/eWallet app and marks the order paid here.
 */
export async function markOrderPaidManually(id: string) {
  await requireStaff();
  const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, id));
  if (!order) throw new Error("Order not found");

  await settleOrder(id);
}

async function settleOrder(id: string) {
  await db
    .update(orders)
    .set({ paymentStatus: "PAID", amountPaid: orders.subtotal, paidAt: new Date(), status: "CONFIRMED", updatedAt: new Date() })
    .where(eq(orders.id, id));
  await awardPointsForOrder(id);
  await logAudit("mark-paid", "order", id);
  await sendPaymentConfirmedEmail(id);
  refreshOrderPages(id);
}

function refreshOrderPages(id: string) {
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/deliveries");
}

/**
 * The customer has sent only part of the money (e.g. RM50 of RM100). The admin records what actually
 * arrived; the order stays PENDING and the customer is told how much is still to pay. Once the
 * recorded total reaches the order total, the order is accepted automatically.
 */
export async function recordPartialPayment(id: string, amountReceived: number) {
  await requireStaff();
  if (!Number.isFinite(amountReceived) || amountReceived <= 0) throw new Error("Enter the amount you received, e.g. 50");
  const [order] = await db.select({ subtotal: orders.subtotal, amountPaid: orders.amountPaid, paymentStatus: orders.paymentStatus }).from(orders).where(eq(orders.id, id));
  if (!order) throw new Error("Order not found");
  if (order.paymentStatus !== "PENDING") throw new Error("This order is no longer awaiting payment");

  const total = parseFloat(order.subtotal);
  const paid = Math.round((parseFloat(order.amountPaid) + amountReceived) * 100) / 100;
  if (paid >= total) {
    await settleOrder(id);
    return { settled: true as const };
  }
  await db
    .update(orders)
    .set({ amountPaid: paid.toFixed(2), receiptUploadedAt: null, updatedAt: new Date() })
    .where(eq(orders.id, id));
  await logAudit("part-payment", "order", id, `RM${amountReceived.toFixed(2)} received, RM${paid.toFixed(2)} of RM${total.toFixed(2)}`);
  await sendPartialPaymentEmail(id);
  refreshOrderPages(id);
  return { settled: false as const, balance: Math.round((total - paid) * 100) / 100 };
}
