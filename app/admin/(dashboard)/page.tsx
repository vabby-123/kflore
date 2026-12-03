import Link from "next/link";
import { and, count, desc, eq, gte, lt, ne, sql, sum } from "drizzle-orm";
import { AlertCircle, CalendarClock, MessageSquareText, ShoppingBag, TrendingUp, Truck, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { enquiries, orderItems, orders, products } from "@/lib/db/schema";
import { StatsCard } from "@/components/admin/stats-card";
import { Badge } from "@/components/ui/badge";
import { MarkPaidButton } from "@/components/admin/mark-paid-button";
import { formatPriceMYR } from "@/lib/utils";
import { FULFILLMENT_BADGE, ORDER_METHOD_LABELS, orderRef } from "@/lib/admin/orders";
import { addDays, deliveryDateValue, formatDateTimeMYT, formatDeliveryDay, startOfDayMYT, startOfWeek, todayMYT } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

async function paidTotal(from: Date) {
  const [row] = await db
    .select({ total: sum(orders.subtotal), n: count() })
    .from(orders)
    .where(and(eq(orders.paymentStatus, "PAID"), gte(sql`coalesce(${orders.paidAt}, ${orders.createdAt})`, from)));
  return { total: Number(row?.total ?? 0), n: row?.n ?? 0 };
}

function Panel({ title, href, linkLabel, children }: { title: string; href?: string; linkLabel?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col border border-taupe/15 bg-white">
      <div className="flex items-center justify-between border-b border-taupe/10 px-5 py-4">
        <h2 className="font-serif-display text-lg text-soft-black">{title}</h2>
        {href && (
          <Link href={href} className="focus-ring text-xs uppercase tracking-label text-burgundy underline underline-offset-4">
            {linkLabel ?? "View all"}
          </Link>
        )}
      </div>
      <div className="flex-1 px-5 py-2">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-taupe">{children}</p>;
}

export default async function AdminDashboardPage() {
  const today = todayMYT();
  const monthStart = `${today.slice(0, 8)}01`;

  const [
    todayPaid,
    weekPaid,
    monthPaid,
    allPaid,
    toConfirm,
    newOrders,
    todayDeliveries,
    upcomingCount,
    newEnquiries,
    recentOrders,
    topProducts,
    productCounts,
  ] = await Promise.all([
    paidTotal(startOfDayMYT(today)),
    paidTotal(startOfDayMYT(startOfWeek(today))),
    paidTotal(startOfDayMYT(monthStart)),
    paidTotal(new Date(0)),
    db
      .select()
      .from(orders)
      .where(and(eq(orders.paymentStatus, "PENDING"), ne(orders.status, "CANCELLED")))
      // Orders with a receipt to check come first.
      .orderBy(sql`${orders.receiptUploadedAt} is null`, desc(orders.createdAt))
      .limit(8),
    db.select({ n: count() }).from(orders).where(eq(orders.status, "NEW")),
    db
      .select()
      .from(orders)
      .where(
        and(
          gte(orders.deliveryDate, deliveryDateValue(today)),
          lt(orders.deliveryDate, deliveryDateValue(addDays(today, 1))),
          ne(orders.status, "CANCELLED")
        )
      )
      .orderBy(orders.deliveryTimeSlot),
    db
      .select({ n: count() })
      .from(orders)
      .where(
        and(
          gte(orders.deliveryDate, deliveryDateValue(addDays(today, 1))),
          lt(orders.deliveryDate, deliveryDateValue(addDays(today, 8))),
          ne(orders.status, "CANCELLED")
        )
      ),
    db.select({ n: count() }).from(enquiries).where(eq(enquiries.status, "NEW")),
    db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8),
    db
      .select({ name: orderItems.name, qty: sum(orderItems.quantity), revenue: sql<string>`sum(${orderItems.price} * ${orderItems.quantity})` })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(eq(orders.paymentStatus, "PAID"), gte(sql`coalesce(${orders.paidAt}, ${orders.createdAt})`, startOfDayMYT(addDays(today, -89)))))
      .groupBy(orderItems.name)
      .orderBy(desc(sql`sum(${orderItems.quantity})`))
      .limit(5),
    db
      .select({ status: products.status, n: count() })
      .from(products)
      .groupBy(products.status),
  ]);

  const published = productCounts.find((p) => p.status === "PUBLISHED")?.n ?? 0;
  const drafts = productCounts.find((p) => p.status === "DRAFT")?.n ?? 0;
  const greetingDate = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-MY", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-2xl text-soft-black">Dashboard</h1>
          <p className="text-sm text-taupe">{greetingDate} · Malaysia time</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs uppercase tracking-label">
          <Link href="/admin/payments?view=to-confirm" className="focus-ring border border-burgundy px-3 py-2 text-burgundy hover:bg-burgundy hover:text-ivory">
            Confirm payments
          </Link>
          <Link href="/admin/deliveries" className="focus-ring border border-taupe/40 px-3 py-2 text-soft-black hover:border-burgundy">
            Delivery schedule
          </Link>
          <Link href="/admin/products/new" className="focus-ring border border-taupe/40 px-3 py-2 text-soft-black hover:border-burgundy">
            Add product
          </Link>
        </div>
      </div>

      {(toConfirm.length > 0 || (newOrders[0]?.n ?? 0) > 0 || (newEnquiries[0]?.n ?? 0) > 0) && (
        <div className="flex flex-wrap gap-3">
          {toConfirm.length > 0 && (
            <Link href="/admin/payments?view=to-confirm" className="focus-ring flex items-center gap-2 border border-gold/50 bg-gold/10 px-4 py-2.5 text-sm text-soft-black hover:border-gold">
              <AlertCircle className="h-4 w-4 text-gold" />
              {toConfirm.length === 8 ? "8+" : toConfirm.length} payment{toConfirm.length === 1 ? "" : "s"} to check and confirm
            </Link>
          )}
          {(newOrders[0]?.n ?? 0) > 0 && (
            <Link href="/admin/payments?status=NEW" className="focus-ring flex items-center gap-2 border border-rose/50 bg-rose/10 px-4 py-2.5 text-sm text-soft-black hover:border-rose">
              <ShoppingBag className="h-4 w-4 text-rose" />
              {newOrders[0].n} new order{newOrders[0].n === 1 ? "" : "s"} not yet contacted
            </Link>
          )}
          {(newEnquiries[0]?.n ?? 0) > 0 && (
            <Link href="/admin/orders" className="focus-ring flex items-center gap-2 border border-taupe/40 bg-white px-4 py-2.5 text-sm text-soft-black hover:border-burgundy">
              <MessageSquareText className="h-4 w-4 text-burgundy" />
              {newEnquiries[0].n} new enquir{newEnquiries[0].n === 1 ? "y" : "ies"}
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label={`Today · ${todayPaid.n} paid`} value={formatPriceMYR(todayPaid.total)} icon={Wallet} />
        <StatsCard label={`This week · ${weekPaid.n} paid`} value={formatPriceMYR(weekPaid.total)} icon={TrendingUp} />
        <StatsCard label={`This month · ${monthPaid.n} paid`} value={formatPriceMYR(monthPaid.total)} icon={TrendingUp} />
        <StatsCard label={`All time · ${allPaid.n} paid`} value={formatPriceMYR(allPaid.total)} icon={TrendingUp} />
        <StatsCard label="Deliveries today" value={todayDeliveries.length} icon={Truck} />
        <StatsCard label="Deliveries next 7 days" value={upcomingCount[0]?.n ?? 0} icon={CalendarClock} />
        <StatsCard label="Live products" value={published} icon={ShoppingBag} />
        <StatsCard label="Draft products" value={drafts} icon={ShoppingBag} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Payments to confirm" href="/admin/payments?view=to-confirm">
          {toConfirm.length === 0 ? (
            <Empty>Nothing waiting. QR and bank-transfer orders appear here until you mark them paid.</Empty>
          ) : (
            <ul className="divide-y divide-taupe/10">
              {toConfirm.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <Link href={`/admin/payments/${o.id}`} className="focus-ring flex flex-col hover:text-burgundy">
                    <span className="font-medium text-soft-black">
                      {o.customerName} · {formatPriceMYR(o.subtotal)}
                    </span>
                    <span className="text-xs text-taupe">
                      #{orderRef(o.id)} · {ORDER_METHOD_LABELS[o.paymentProvider ?? ""] ?? o.paymentProvider} · {formatDateTimeMYT(o.createdAt)}
                    </span>
                    {o.receiptUploadedAt ? (
                      <span className="text-xs font-medium text-green-700">Receipt uploaded, check and confirm</span>
                    ) : (
                      <span className="text-xs text-taupe">No receipt yet</span>
                    )}
                  </Link>
                  <MarkPaidButton id={o.id} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Today's deliveries & pickups" href="/admin/deliveries" linkLabel="Full schedule">
          {todayDeliveries.length === 0 ? (
            <Empty>No deliveries booked for today.</Empty>
          ) : (
            <ul className="divide-y divide-taupe/10">
              {todayDeliveries.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <Link href={`/admin/payments/${o.id}`} className="focus-ring flex min-w-0 flex-col hover:text-burgundy">
                    <span className="font-medium text-soft-black">
                      {o.fulfillment === "pickup" ? "PICKUP · " : ""}
                      {o.deliveryTimeSlot || "Any time"} · {o.customerName}
                    </span>
                    <span className="truncate text-xs text-taupe">{o.deliveryAddress || o.deliveryArea || "No address"}</span>
                  </Link>
                  <Badge variant={FULFILLMENT_BADGE[o.status] ?? "muted"}>{o.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Latest orders" href="/admin/payments">
          {recentOrders.length === 0 ? (
            <Empty>No orders yet. They appear here as soon as a customer checks out.</Empty>
          ) : (
            <ul className="divide-y divide-taupe/10">
              {recentOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <Link href={`/admin/payments/${o.id}`} className="focus-ring flex flex-col hover:text-burgundy">
                    <span className="font-medium text-soft-black">
                      {o.customerName} · {formatPriceMYR(o.subtotal)}
                    </span>
                    <span className="text-xs text-taupe">
                      #{orderRef(o.id)} · {formatDateTimeMYT(o.createdAt)}
                      {o.deliveryDate ? ` · deliver ${formatDeliveryDay(o.deliveryDate)}` : ""}
                    </span>
                  </Link>
                  <div className="flex shrink-0 gap-1.5">
                    <Badge variant={o.paymentStatus === "PAID" ? "gold" : "muted"}>{o.paymentStatus}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Top sellers · last 90 days">
          {topProducts.length === 0 ? (
            <Empty>Best-selling designs appear here once orders are paid.</Empty>
          ) : (
            <ul className="divide-y divide-taupe/10">
              {topProducts.map((p, i) => (
                <li key={p.name} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="text-soft-black">
                    <span className="mr-2 text-taupe">{i + 1}.</span>
                    {p.name}
                  </span>
                  <span className="text-xs text-taupe">
                    {p.qty} sold · {formatPriceMYR(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
