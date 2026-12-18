import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { deleteReceipt, ReceiptError, saveReceipt } from "@/lib/storage/receipts";
import { logAudit } from "@/lib/actions/audit";
import { sendPartialPaymentEmail, sendReceiptUploadedNotification } from "@/lib/email/order-emails";

export const dynamic = "force-dynamic";

/**
 * The customer uploads their payment receipt from the order confirmation page. The order id in the
 * URL is long and random, and it's the same link the customer already has, so knowing it is the
 * permission. Only unpaid, uncancelled orders accept a receipt; a new upload replaces the old one.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order] = await db
    .select({ id: orders.id, subtotal: orders.subtotal, amountPaid: orders.amountPaid, paymentStatus: orders.paymentStatus, status: orders.status, receiptFile: orders.receiptFile })
    .from(orders)
    .where(eq(orders.id, id));
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.paymentStatus === "PAID") return NextResponse.json({ error: "This order is already marked as paid." }, { status: 409 });
  if (order.status === "CANCELLED" || order.paymentStatus === "CANCELLED") {
    return NextResponse.json({ error: "This order has been cancelled." }, { status: 409 });
  }

  let file: FormDataEntryValue | null;
  let amountField: FormDataEntryValue | null = null;
  try {
    const form = await request.formData();
    file = form.get("receipt");
    amountField = form.get("amount");
  } catch {
    return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });

  const total = parseFloat(order.subtotal);
  const paidBefore = parseFloat(order.amountPaid);
  const balance = Math.round((total - paidBefore) * 100) / 100;
  const declared = Math.round(parseFloat(String(amountField ?? "")) * 100) / 100;
  if (!Number.isFinite(declared) || declared <= 0) return NextResponse.json({ error: "Please enter the amount you paid." }, { status: 400 });
  if (declared > balance + 0.005) return NextResponse.json({ error: `The amount is more than the balance of RM${balance.toFixed(2)}.` }, { status: 400 });
  // Less than the balance = a part payment: the order stays pending and the customer is told, automatically, what is left to pay.
  const partial = declared < balance - 0.005;

  try {
    const name = await saveReceipt(order.id, file);
    await db
      .update(orders)
      .set({
        receiptFile: name,
        // After a part payment the form opens again for the balance, so the "received" state is cleared.
        receiptUploadedAt: partial ? null : new Date(),
        receiptAmount: declared.toFixed(2),
        amountPaid: partial ? (paidBefore + declared).toFixed(2) : order.amountPaid,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    await deleteReceipt(order.receiptFile);
    await logAudit("receipt-uploaded", "order", order.id, `customer says RM${declared.toFixed(2)} paid${partial ? " (part payment)" : ""}`);
    await sendReceiptUploadedNotification(order.id);
    if (partial) await sendPartialPaymentEmail(order.id);
    return NextResponse.json({ ok: true, partial, paid: paidBefore + declared, balance: Math.round((balance - declared) * 100) / 100 });
  } catch (err) {
    if (err instanceof ReceiptError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[receipt] upload failed", err);
    return NextResponse.json({ error: "We couldn't save your receipt. Please try again, or send it to us on WhatsApp." }, { status: 500 });
  }
}
