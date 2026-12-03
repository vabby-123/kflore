"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { requireStaff } from "./guard";
import { logAudit } from "./audit";
import { awardPointsForOrder } from "@/lib/rewards-server";
import { sendPaymentConfirmedEmail } from "@/lib/email/order-emails";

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

  await db.update(orders).set({ paymentStatus: "PAID", paidAt: new Date(), status: "CONFIRMED", updatedAt: new Date() }).where(eq(orders.id, id));
  await awardPointsForOrder(id);
  await logAudit("mark-paid", "order", id);
  await sendPaymentConfirmedEmail(id);
  revalidatePath("/admin/payments");
  revalidatePath(`/admin/payments/${id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/deliveries");
}
