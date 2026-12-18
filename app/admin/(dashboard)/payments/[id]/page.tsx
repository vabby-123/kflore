import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { auditLogs, orderItems, orders, users } from "@/lib/db/schema";
import { Badge } from "@/components/ui/badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { MarkPaidButton } from "@/components/admin/mark-paid-button";
import { RecordPaymentForm } from "@/components/admin/record-payment-form";
import { CopyButton } from "@/components/ecommerce/copy-button";
import { formatPriceMYR } from "@/lib/utils";
import { ORDER_METHOD_LABELS, PAYMENT_BADGE, customerWhatsAppUrl, orderRef } from "@/lib/admin/orders";
import { formatDateTimeMYT, formatDeliveryDay } from "@/lib/admin/time";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, string> = {
  "receipt-uploaded": "Customer uploaded a payment receipt",
  create: "Order placed",
  "update-status": "Fulfillment status changed to",
  "mark-paid": "Marked as paid",
  "part-payment": "Part payment recorded:",
};

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs uppercase tracking-label text-taupe">{label}</span>
      <div className="text-sm text-soft-black">{children}</div>
    </div>
  );
}

export default async function AdminPaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) notFound();

  const sameCustomer = [order.phone ? eq(orders.phone, order.phone) : undefined, order.email ? eq(orders.email, order.email) : undefined].filter(
    (c) => c !== undefined
  );

  const [items, history, otherOrders] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db
      .select({ id: auditLogs.id, action: auditLogs.action, details: auditLogs.details, createdAt: auditLogs.createdAt, userName: users.name })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(and(eq(auditLogs.entity, "order"), eq(auditLogs.entityId, id)))
      .orderBy(desc(auditLogs.createdAt)),
    sameCustomer.length
      ? db
          .select()
          .from(orders)
          .where(and(ne(orders.id, id), or(...sameCustomer)))
          .orderBy(desc(orders.createdAt))
          .limit(10)
      : Promise.resolve([]),
  ]);

  const canMarkPaid = order.paymentStatus === "PENDING";
  const total = parseFloat(order.subtotal);
  const paidSoFar = order.paymentStatus === "PAID" ? total : Math.min(total, parseFloat(order.amountPaid));
  const balance = Math.round((total - paidSoFar) * 100) / 100;
  const partlyPaid = canMarkPaid && paidSoFar > 0;
  const waUrl = customerWhatsAppUrl(order.phone);
  const pickup = order.fulfillment === "pickup";
  // Ready-to-send WhatsApp message with the order details, for staff to send in one tap.
  const waMessage = [
    `Hi ${order.customerName.split(" ")[0]}, thank you for your KFLORÉ order #${orderRef(order)}.`,
    "",
    ...items.map((i) => `${i.quantity} x ${i.name}${i.variant ? ` (${i.variant})` : ""}`),
    `Total: ${formatPriceMYR(order.subtotal)}`,
    order.paymentStatus === "PAID"
      ? "Payment: received, thank you!"
      : partlyPaid
        ? `Order pending: we received ${formatPriceMYR(paidSoFar)} of ${formatPriceMYR(total)}. Once the remaining ${formatPriceMYR(balance)} is paid, your order will be accepted.`
        : `Payment: awaiting ${ORDER_METHOD_LABELS[order.paymentProvider ?? ""] ?? "payment"}`,
    pickup
      ? `Self pickup${order.deliveryDate ? ` on ${formatDeliveryDay(order.deliveryDate, { weekday: true })}` : ""}${order.deliveryTimeSlot ? `, ${order.deliveryTimeSlot}` : ""}. Your pickup code is ${order.pickupCode}.`
      : `Delivery${order.deliveryDate ? ` on ${formatDeliveryDay(order.deliveryDate, { weekday: true })}` : ""}${order.deliveryTimeSlot ? `, ${order.deliveryTimeSlot}` : ""}.${order.pickupCode ? ` Your order code is ${order.pickupCode}.` : ""}`,
    "",
    `Your order page: ${SITE_URL}/checkout/confirmation/${order.id}`,
  ].join("\n");
  const waConfirmUrl = waUrl ? `${waUrl}?text=${encodeURIComponent(waMessage)}` : null;
  const itemsTotal = items.reduce((s, i) => s + parseFloat(i.price) * i.quantity, 0);
  const discount = parseFloat(order.discountAmount ?? "0");
  const deliveryFee = Math.round((parseFloat(order.subtotal) - itemsTotal + discount) * 100) / 100;

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Link href="/admin/payments" className="focus-ring flex w-fit items-center gap-1.5 text-xs uppercase tracking-label text-taupe hover:text-burgundy">
        <ArrowLeft className="h-4 w-4" /> All orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl text-soft-black">Order #{orderRef(order)}</h1>
          <p className="text-sm text-taupe">Placed {formatDateTimeMYT(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={PAYMENT_BADGE[order.paymentStatus] ?? "muted"}>{partlyPaid ? "PART PAID" : order.paymentStatus}</Badge>
          {canMarkPaid && <MarkPaidButton id={order.id} />}
        </div>
      </div>

      {canMarkPaid && (
        <p className="border border-gold/40 bg-gold/10 p-4 text-sm text-soft-black">
          Waiting for payment of <strong>{formatPriceMYR(order.subtotal)}</strong> by {ORDER_METHOD_LABELS[order.paymentProvider ?? ""] ?? order.paymentProvider}.
          Check that this amount has arrived in your account, then press &ldquo;Mark as Paid&rdquo;. The order moves to CONFIRMED.
          {partlyPaid && (
            <>
              {" "}
              <strong>
                Part paid: {formatPriceMYR(paidSoFar)} received, {formatPriceMYR(balance)} still to pay.
              </strong>
            </>
          )}
        </p>
      )}

      {canMarkPaid && (
        <div className="flex flex-col gap-3 border border-taupe/15 bg-white p-6">
          <h2 className="font-serif-display text-lg text-soft-black">Customer paid only part?</h2>
          <p className="text-sm text-taupe">
            When a customer uploads a receipt for less than the full amount, the order is marked part paid and they are emailed the balance automatically, with no approval from you. Use this box to correct the total that really arrived in your account (e.g. 50 of {formatPriceMYR(total)}). If it reaches the full amount, the order is accepted. Then press &ldquo;Send order details on WhatsApp&rdquo; to tell them there too.
          </p>
          <RecordPaymentForm id={order.id} total={total} paid={paidSoFar} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {waConfirmUrl && (
          <a href={waConfirmUrl} target="_blank" rel="noopener noreferrer" className="focus-ring flex items-center gap-1.5 bg-[#25D366] px-3 py-2 text-xs uppercase tracking-label text-white hover:bg-[#1ebe5b]">
            <MessageCircle className="h-4 w-4" /> Send order details on WhatsApp
          </a>
        )}
        {waUrl && (
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="focus-ring flex items-center gap-1.5 bg-[#25D366] px-3 py-2 text-xs uppercase tracking-label text-white hover:bg-[#1ebe5b]">
            <MessageCircle className="h-4 w-4" /> WhatsApp (blank)
          </a>
        )}
        {order.phone && (
          <a href={`tel:${order.phone}`} className="focus-ring flex items-center gap-1.5 border border-taupe/40 bg-white px-3 py-2 text-xs uppercase tracking-label hover:border-burgundy">
            <Phone className="h-4 w-4" /> Call
          </a>
        )}
        {order.email && (
          <a href={`mailto:${order.email}`} className="focus-ring flex items-center gap-1.5 border border-taupe/40 bg-white px-3 py-2 text-xs uppercase tracking-label hover:border-burgundy">
            <Mail className="h-4 w-4" /> Email
          </a>
        )}
        {order.deliveryAddress && <CopyButton text={order.deliveryAddress} label="Copy address" />}
      </div>

      {(order.receiptFile || canMarkPaid) && (
        <div id="receipt" className="flex flex-col gap-3 border border-taupe/15 bg-white p-6">
          <h2 className="font-serif-display text-lg text-soft-black">Payment receipt</h2>
          {order.receiptFile ? (
            <>
              <p className="text-sm text-taupe">
                {order.receiptUploadedAt ? `Uploaded by the customer ${formatDateTimeMYT(order.receiptUploadedAt)}.` : "Earlier receipt (for the part payment already recorded). Waiting for the customer's new receipt."} {order.receiptAmount ? ` The customer says they paid ${formatPriceMYR(order.receiptAmount)}.` : ""} Check the amount ({formatPriceMYR(balance || total)}) and reference #{orderRef(order)} against your bank or eWallet app before marking it paid.
              </p>
              {order.receiptFile.endsWith(".pdf") ? (
                <a href={`/api/admin/receipts/${order.id}`} target="_blank" rel="noopener noreferrer" className="focus-ring w-fit border border-burgundy px-3 py-2 text-xs uppercase tracking-label text-burgundy">
                  Open receipt (PDF)
                </a>
              ) : (
                <a href={`/api/admin/receipts/${order.id}`} target="_blank" rel="noopener noreferrer" className="focus-ring w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-protected file; next/image would cache it publicly */}
                  <img src={`/api/admin/receipts/${order.id}`} alt="Payment receipt uploaded by the customer" className="max-h-[480px] w-auto border border-taupe/20" />
                </a>
              )}
            </>
          ) : (
            <p className="text-sm text-taupe">The customer hasn&rsquo;t uploaded a receipt yet. They can upload one from their order page, or send it on WhatsApp.</p>
          )}
        </div>
      )}

      <div className="grid gap-6 border border-taupe/15 bg-white p-6 sm:grid-cols-2">
        {order.pickupCode && (
          <Field label={pickup ? "Self pickup" : "Order code"} wide>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-taupe">{pickup ? "Pickup code" : "Code"}</span>
              <span className="border border-burgundy px-3 py-1 font-mono text-xl tracking-[0.3em] text-burgundy">{order.pickupCode}</span>
              {pickup && <span className="text-xs text-taupe">Check the customer&rsquo;s code matches before handing over.</span>}
            </div>
          </Field>
        )}
        <Field label="Customer">
          <div className="flex flex-col">
            <span className="font-medium">{order.customerName}</span>
            <span>{order.phone}</span>
            <span>{order.email}</span>
          </div>
        </Field>
        {pickup ? (
          <Field label="Collection">Customer collects from the shop</Field>
        ) : (
          <Field label="Deliver to">
            <span className="whitespace-pre-line">{order.deliveryAddress || "—"}</span>
            {order.deliveryArea && <span className="block text-xs text-taupe">Area: {order.deliveryArea}</span>}
          </Field>
        )}
        <Field label={pickup ? "Pickup date / time" : "Delivery date / time"}>
          {order.deliveryDate ? formatDeliveryDay(order.deliveryDate, { weekday: true }) : "—"}
          {order.deliveryTimeSlot ? ` · ${order.deliveryTimeSlot}` : ""}
        </Field>
        <Field label="Payment method">{ORDER_METHOD_LABELS[order.paymentProvider ?? ""] ?? order.paymentProvider ?? "—"}</Field>
        {order.cardMessage && (
          <Field label="Message on the card" wide>
            <span className="block whitespace-pre-line border-l-2 border-gold pl-3 italic">{order.cardMessage}</span>
          </Field>
        )}
        {order.notes && (
          <Field label="Customer's notes" wide>
            <span className="whitespace-pre-line">{order.notes}</span>
          </Field>
        )}
        <Field label="Fulfillment status">
          <OrderStatusSelect key={order.status} id={order.id} status={order.status} />
        </Field>
        <Field label="Paid at">{order.paidAt ? formatDateTimeMYT(order.paidAt) : "—"}</Field>
      </div>

      <div className="border border-taupe/15 bg-white p-6">
        <h2 className="mb-4 font-serif-display text-lg text-soft-black">Items</h2>
        <ul className="flex flex-col divide-y divide-taupe/10">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-3 text-sm">
              <span>
                {item.quantity} × {item.name}
                {item.variant && <span className="text-taupe"> ({item.variant})</span>}
              </span>
              <span className="text-soft-black">{formatPriceMYR((parseFloat(item.price) * item.quantity).toFixed(2))}</span>
            </li>
          ))}
        </ul>
        {(discount > 0 || deliveryFee > 0) && (
          <div className="flex flex-col gap-1 border-t border-taupe/20 pt-3 text-sm text-taupe">
            <div className="flex justify-between">
              <span>Items</span>
              <span>{formatPriceMYR(itemsTotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between">
                <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
                <span>− {formatPriceMYR(discount)}</span>
              </div>
            )}
            {deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>Delivery{order.deliveryArea ? ` · ${order.deliveryArea.split(" · ")[0]}` : ""}</span>
                <span>+ {formatPriceMYR(deliveryFee)}</span>
              </div>
            )}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between border-t border-taupe/20 pt-4 text-sm font-medium">
          <span>Total payable</span>
          <span>{formatPriceMYR(order.subtotal)}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="border border-taupe/15 bg-white p-6">
          <h2 className="mb-4 font-serif-display text-lg text-soft-black">History</h2>
          <ol className="flex flex-col gap-3 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-col">
                <span className="text-soft-black">
                  {ACTION_LABELS[h.action] ?? h.action} {h.action === "update-status" ? h.details : ""}
                </span>
                <span className="text-xs text-taupe">
                  {formatDateTimeMYT(h.createdAt)} · {h.userName || "System"}
                </span>
              </li>
            ))}
            <li className="flex flex-col">
              <span className="text-soft-black">Order placed on the website</span>
              <span className="text-xs text-taupe">{formatDateTimeMYT(order.createdAt)}</span>
            </li>
          </ol>
        </div>

        <div className="border border-taupe/15 bg-white p-6">
          <h2 className="mb-4 font-serif-display text-lg text-soft-black">Other orders from this customer</h2>
          {otherOrders.length === 0 ? (
            <p className="text-sm text-taupe">This is their first order.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-taupe/10 text-sm">
              {otherOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between py-2.5">
                  <Link href={`/admin/payments/${o.id}`} className="focus-ring hover:text-burgundy">
                    #{orderRef(o)} · {formatDateTimeMYT(o.createdAt)}
                  </Link>
                  <span className="flex items-center gap-2">
                    {formatPriceMYR(o.subtotal)}
                    <Badge variant={PAYMENT_BADGE[o.paymentStatus] ?? "muted"}>{o.paymentStatus}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
