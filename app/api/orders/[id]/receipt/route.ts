import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { deleteReceipt, ReceiptError, saveReceipt } from "@/lib/storage/receipts";
import { logAudit } from "@/lib/actions/audit";
import { sendReceiptUploadedNotification } from "@/lib/email/order-emails";

export const dynamic = "force-dynamic";

/**
 * The customer uploads their payment receipt from the order confirmation page. The order id in the
 * URL is long and random, and it's the same link the customer already has, so knowing it is the
 * permission. Only unpaid, uncancelled orders accept a receipt; a new upload replaces the old one.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order] = await db
    .select({ id: orders.id, paymentStatus: orders.paymentStatus, status: orders.status, receiptFile: orders.receiptFile })
    .from(orders)
    .where(eq(orders.id, id));
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.paymentStatus === "PAID") return NextResponse.json({ error: "This order is already marked as paid." }, { status: 409 });
  if (order.status === "CANCELLED" || order.paymentStatus === "CANCELLED") {
    return NextResponse.json({ error: "This order has been cancelled." }, { status: 409 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("receipt");
  } catch {
    return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });

  try {
    const name = await saveReceipt(order.id, file);
    await db.update(orders).set({ receiptFile: name, receiptUploadedAt: new Date(), updatedAt: new Date() }).where(eq(orders.id, order.id));
    await deleteReceipt(order.receiptFile);
    await logAudit("receipt-uploaded", "order", order.id, order.receiptFile ? "replaced earlier receipt" : undefined);
    await sendReceiptUploadedNotification(order.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ReceiptError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[receipt] upload failed", err);
    return NextResponse.json({ error: "We couldn't save your receipt. Please try again, or send it to us on WhatsApp." }, { status: 500 });
  }
}
