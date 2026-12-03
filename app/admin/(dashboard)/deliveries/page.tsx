import Link from "next/link";
import { and, asc, desc, gte, isNull, lt, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { Badge } from "@/components/ui/badge";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { formatPriceMYR } from "@/lib/utils";
import { PAYMENT_BADGE, customerWhatsAppUrl, orderRef } from "@/lib/admin/orders";
import { addDays, deliveryDateValue, deliveryYmd, formatDeliveryDay, isValidYmd, todayMYT } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

const RANGES = [
  { key: "7", label: "Next 7 days", days: 7 },
  { key: "14", label: "Next 14 days", days: 14 },
  { key: "30", label: "Next 30 days", days: 30 },
] as const;

function OrderCard({ o, showDate }: { o: typeof orders.$inferSelect; showDate?: boolean }) {
  const wa = customerWhatsAppUrl(o.phone);
  return (
    <li className="flex flex-col gap-2 border border-taupe/15 bg-white p-4 text-sm sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <Link href={`/admin/payments/${o.id}`} className="focus-ring font-medium text-soft-black hover:text-burgundy">
          {o.fulfillment === "pickup" && <Badge variant="rose" className="mr-2">Pickup {o.pickupCode}</Badge>}
          {showDate && o.deliveryDate ? `${formatDeliveryDay(o.deliveryDate, { weekday: true })} · ` : ""}
          {o.deliveryTimeSlot || "Any time"} · {o.customerName} <span className="text-xs text-taupe">#{orderRef(o.id)}</span>
        </Link>
        <span className="whitespace-pre-line text-taupe">{o.fulfillment === "pickup" ? "Customer collects from the shop" : o.deliveryAddress || o.deliveryArea || "No address given"}</span>
        {o.cardMessage && <span className="italic text-soft-black">Card: &ldquo;{o.cardMessage}&rdquo;</span>}
        <span className="text-xs text-taupe">
          {o.phone}
          {wa && (
            <>
              {" · "}
              <a href={wa} target="_blank" rel="noopener noreferrer" className="text-burgundy underline underline-offset-2">
                WhatsApp
              </a>
            </>
          )}
          {" · "}
          {formatPriceMYR(o.subtotal)}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant={PAYMENT_BADGE[o.paymentStatus] ?? "muted"}>{o.paymentStatus}</Badge>
        <OrderStatusSelect key={`${o.id}-${o.status}`} id={o.id} status={o.status} />
      </div>
    </li>
  );
}

export default async function AdminDeliveriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (k: string) => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const today = todayMYT();
  const range = RANGES.find((r) => r.key === one("range")) ?? RANGES[0];
  const start = isValidYmd(one("from")) ? one("from")! : today;
  const end = addDays(start, range.days);
  const showCancelled = one("cancelled") === "1";

  const [rows, overdue, undated] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(
        and(
          gte(orders.deliveryDate, deliveryDateValue(start)),
          lt(orders.deliveryDate, deliveryDateValue(end)),
          showCancelled ? undefined : ne(orders.status, "CANCELLED")
        )
      )
      .orderBy(asc(orders.deliveryDate), asc(orders.deliveryTimeSlot)),
    // Past delivery dates that were never marked completed: easy to forget.
    db
      .select()
      .from(orders)
      .where(and(lt(orders.deliveryDate, deliveryDateValue(today)), ne(orders.status, "COMPLETED"), ne(orders.status, "CANCELLED")))
      .orderBy(desc(orders.deliveryDate))
      .limit(20),
    db
      .select()
      .from(orders)
      .where(and(isNull(orders.deliveryDate), ne(orders.status, "COMPLETED"), ne(orders.status, "CANCELLED")))
      .orderBy(desc(orders.createdAt))
      .limit(20),
  ]);

  const byDay = new Map<string, typeof rows>();
  for (let d = start; d < end; d = addDays(d, 1)) byDay.set(d, []);
  for (const o of rows) byDay.get(deliveryYmd(o.deliveryDate!))?.push(o);

  const href = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { range: range.key, from: start === today ? undefined : start, cancelled: showCancelled ? "1" : undefined, ...p };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "range" && v === "7")) q.set(k, v);
    const s = q.toString();
    return `/admin/deliveries${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif-display text-2xl text-soft-black">Delivery Schedule</h1>
        <p className="max-w-3xl text-sm text-taupe">
          Deliveries and self pickups by the date the customer picked. Set each one to COMPLETED once it has been delivered.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <Link
            key={r.key}
            href={href({ range: r.key })}
            className={`focus-ring border px-3 py-1.5 text-xs uppercase tracking-label ${
              r.key === range.key ? "border-burgundy bg-burgundy text-ivory" : "border-taupe/30 bg-white hover:border-burgundy"
            }`}
          >
            {r.label}
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-taupe/30" />
        <Link href={href({ from: addDays(start, -range.days) })} className="focus-ring border border-taupe/30 bg-white px-3 py-1.5 text-xs uppercase tracking-label hover:border-burgundy">
          ← Earlier
        </Link>
        {start !== today && (
          <Link href={href({ from: undefined })} className="focus-ring border border-taupe/30 bg-white px-3 py-1.5 text-xs uppercase tracking-label hover:border-burgundy">
            Today
          </Link>
        )}
        <Link href={href({ from: addDays(start, range.days) })} className="focus-ring border border-taupe/30 bg-white px-3 py-1.5 text-xs uppercase tracking-label hover:border-burgundy">
          Later →
        </Link>
        <Link href={href({ cancelled: showCancelled ? undefined : "1" })} className="focus-ring ml-auto text-xs uppercase tracking-label text-taupe underline underline-offset-4 hover:text-burgundy">
          {showCancelled ? "Hide cancelled" : "Show cancelled"}
        </Link>
      </div>

      {overdue.length > 0 && start === today && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-medium uppercase tracking-label text-burgundy">Past delivery date, not marked completed ({overdue.length})</h2>
          <ul className="flex flex-col gap-2">
            {overdue.map((o) => (
              <OrderCard key={o.id} o={o} showDate />
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-5">
        {[...byDay.entries()].map(([day, list]) => (
          <section key={day} className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-label text-soft-black">
              {formatDeliveryDay(deliveryDateValue(day), { weekday: true })}
              {day === today && <Badge variant="solid">Today</Badge>}
              {day === addDays(today, 1) && <Badge variant="gold">Tomorrow</Badge>}
              <span className="text-taupe">· {list.length === 0 ? "no deliveries" : `${list.length} deliver${list.length === 1 ? "y" : "ies"}`}</span>
            </h2>
            {list.length > 0 && (
              <ul className="flex flex-col gap-2">
                {list.map((o) => (
                  <OrderCard key={o.id} o={o} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {undated.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-medium uppercase tracking-label text-taupe">Open orders with no delivery date ({undated.length})</h2>
          <ul className="flex flex-col gap-2">
            {undated.map((o) => (
              <OrderCard key={o.id} o={o} />
            ))}
          </ul>
        </section>
      )}

    </div>
  );
}
