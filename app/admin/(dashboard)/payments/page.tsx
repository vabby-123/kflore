import Link from "next/link";
import { count, desc, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { MarkPaidButton } from "@/components/admin/mark-paid-button";
import { OrderFiltersBar } from "@/components/admin/order-filters";
import { formatPriceMYR } from "@/lib/utils";
import { ORDER_METHOD_LABELS, PAYMENT_BADGE, orderRef, orderWhere, parseOrderFilters } from "@/lib/admin/orders";
import { formatDateTimeMYT, formatDeliveryDay } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const filters = parseOrderFilters(params);
  const where = orderWhere(filters);
  const page = Math.max(1, Number(Array.isArray(params.page) ? params.page[0] : params.page) || 1);

  const [rows, [totals]] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: count(), total: sum(orders.subtotal) }).from(orders).where(where),
  ]);

  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) query.set(k, v);
  const pageHref = (p: number) => {
    const q = new URLSearchParams(query);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return `/admin/payments${s ? `?${s}` : ""}`;
  };
  const pages = Math.max(1, Math.ceil((totals?.n ?? 0) / PAGE_SIZE));
  const isFiltered = query.toString().length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif-display text-2xl text-soft-black">Orders &amp; Payments</h1>
        <p className="max-w-3xl text-sm text-taupe">
          Every order placed on the website. Customers pay by DuitNow QR, TNG QR or bank transfer: check your banking or
          eWallet app, then press &ldquo;Mark as Paid&rdquo; once the money has arrived.
        </p>
      </div>

      <OrderFiltersBar filters={filters} exportHref={`/api/admin/orders/export${query.toString() ? `?${query}` : ""}`} />

      <p className="text-sm text-taupe">
        {totals?.n ?? 0} order{totals?.n === 1 ? "" : "s"}
        {isFiltered ? " match" : " in total"} · worth {formatPriceMYR(Number(totals?.total ?? 0))}
      </p>

      <DataTable
        rows={rows}
        emptyMessage={isFiltered ? "No orders match these filters." : "No online orders yet. They'll appear here once a customer checks out on the website."}
        columns={[
          {
            header: "Order",
            render: (o) => (
              <Link href={`/admin/payments/${o.id}`} className="focus-ring flex flex-col hover:text-burgundy">
                <span className="font-medium">#{orderRef(o.id)}</span>
                <span className="text-xs text-taupe">{formatDateTimeMYT(o.createdAt)}</span>
              </Link>
            ),
          },
          {
            header: "Customer",
            render: (o) => (
              <Link href={`/admin/payments/${o.id}`} className="focus-ring flex flex-col hover:text-burgundy">
                <span className="font-medium text-soft-black">{o.customerName}</span>
                <span className="text-xs text-taupe">{o.phone || o.email}</span>
              </Link>
            ),
          },
          {
            header: "Delivery",
            render: (o) => (
              <div className="flex flex-col">
                <span>
                  {o.fulfillment === "pickup" && <Badge variant="rose" className="mr-1.5">Pickup</Badge>}
                  {o.deliveryDate ? formatDeliveryDay(o.deliveryDate, { weekday: true }) : "—"}
                </span>
                <span className="text-xs text-taupe">{o.deliveryTimeSlot || o.deliveryArea || ""}</span>
              </div>
            ),
          },
          { header: "Method", render: (o) => ORDER_METHOD_LABELS[o.paymentProvider ?? ""] ?? o.paymentProvider ?? "—" },
          { header: "Amount", render: (o) => <span className="font-medium">{formatPriceMYR(o.subtotal)}</span> },
          {
            header: "Payment",
            render: (o) => (
              <div className="flex flex-col items-start gap-1">
                <Badge variant={PAYMENT_BADGE[o.paymentStatus] ?? "muted"}>{o.paymentStatus}</Badge>
                {o.receiptUploadedAt && o.paymentStatus === "PENDING" && (
                  <Link href={`/admin/payments/${o.id}#receipt`} className="focus-ring text-[11px] font-medium text-green-700 underline underline-offset-2">
                    Receipt uploaded
                  </Link>
                )}
              </div>
            ),
          },
          { header: "Fulfillment", render: (o) => <OrderStatusSelect key={`${o.id}-${o.status}`} id={o.id} status={o.status} /> },
          {
            header: "Action",
            className: "text-right",
            render: (o) => (o.paymentStatus === "PENDING" ? <MarkPaidButton id={o.id} /> : null),
          },
        ]}
      />

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="focus-ring text-burgundy underline underline-offset-4">
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-taupe">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="focus-ring text-burgundy underline underline-offset-4">
              Older →
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
