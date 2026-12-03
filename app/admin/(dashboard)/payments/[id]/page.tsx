import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { auditLogs, orderItems, orders, users } from "@/lib/db/schema";
import { Badge } from "@/components/ui/badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { MarkPaidButton } from "@/components/admin/mark-paid-button";
import { CopyButton } from "@/components/ecommerce/copy-button";
import { formatPriceMYR } from "@/lib/utils";
import { ORDER_METHOD_LABELS, PAYMENT_BADGE, customerWhatsAppUrl, orderRef } from "@/lib/admin/orders";
import { formatDateTimeMYT, formatDeliveryDay } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, string> = {
  "update-status": "Fulfillment status changed to",
  "mark-paid": "Marked as paid",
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

  const billplzDashboardUrl =
    order.paymentProvider === "billplz" && order.providerBillId
      ? `https://www.billplz${process.env.BILLPLZ_SANDBOX === "false" ? "" : "-sandbox"}.com/bills/${order.providerBillId}`
      : null;
  const canMarkPaid = order.paymentProvider !== "billplz" && order.paymentStatus === "PENDING";
  const waUrl = customerWhatsAppUrl(order.phone);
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
          <h1 className="font-serif-display text-2xl text-soft-black">Order #{orderRef(order.id)}</h1>
          <p className="text-sm text-taupe">Placed {formatDateTimeMYT(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={PAYMENT_BADGE[order.paymentStatus] ?? "muted"}>{order.paymentStatus}</Badge>
          {canMarkPaid && <MarkPaidButton id={order.id} />}
        </div>
      </div>

      {canMarkPaid && (
        <p className="border border-gold/40 bg-gold/10 p-4 text-sm text-soft-black">
          Waiting for payment of <strong>{formatPriceMYR(order.subtotal)}</strong> by {ORDER_METHOD_LABELS[order.paymentProvider ?? ""] ?? order.paymentProvider}.
          Check that this amount has arrived in your account, then press &ldquo;Mark as Paid&rdquo;. The order moves to CONFIRMED.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {waUrl && (
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="focus-ring flex items-center gap-1.5 bg-[#25D366] px-3 py-2 text-xs uppercase tracking-label text-white hover:bg-[#1ebe5b]">
            <MessageCircle className="h-4 w-4" /> WhatsApp customer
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

      <div className="grid gap-6 border border-taupe/15 bg-white p-6 sm:grid-cols-2">
        <Field label="Customer">
          <div className="flex flex-col">
            <span className="font-medium">{order.customerName}</span>
            <span>{order.phone}</span>
            <span>{order.email}</span>
          </div>
        </Field>
        <Field label="Deliver to">
          <span className="whitespace-pre-line">{order.deliveryAddress || "—"}</span>
          {order.deliveryArea && <span className="block text-xs text-taupe">Area: {order.deliveryArea}</span>}
        </Field>
        <Field label="Delivery date / time">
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
        {billplzDashboardUrl && (
          <Field label="Billplz bill" wide>
            <a href={billplzDashboardUrl} target="_blank" rel="noopener noreferrer" className="focus-ring text-burgundy underline underline-offset-4">
              {order.providerBillId}
            </a>
          </Field>
        )}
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
            {order.paidAt && order.paymentProvider === "billplz" && (
              <li className="flex flex-col">
                <span className="text-soft-black">Paid online (confirmed by Billplz)</span>
                <span className="text-xs text-taupe">{formatDateTimeMYT(order.paidAt)}</span>
              </li>
            )}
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
                    #{orderRef(o.id)} · {formatDateTimeMYT(o.createdAt)}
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
