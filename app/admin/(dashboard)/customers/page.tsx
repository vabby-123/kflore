import Link from "next/link";
import { desc } from "drizzle-orm";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { DataTable } from "@/components/admin/data-table";
import { formatPriceMYR } from "@/lib/utils";
import { customerKey, customerWhatsAppUrl } from "@/lib/admin/orders";
import { formatDateMYT } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  orders: number;
  paidOrders: number;
  totalPaid: number;
  firstOrder: Date;
  lastOrder: Date;
}

const SORTS = {
  recent: { label: "Most recent", fn: (a: Customer, b: Customer) => b.lastOrder.getTime() - a.lastOrder.getTime() },
  spent: { label: "Top spenders", fn: (a: Customer, b: Customer) => b.totalPaid - a.totalPaid },
  orders: { label: "Most orders", fn: (a: Customer, b: Customer) => b.orders - a.orders },
} as const;

/** Everyone who has ordered on the website, grouped by phone number (or email), with what they've spent. */
export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const one = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const q = one("q")?.toLowerCase();
  const sortKey = (one("sort") ?? "recent") in SORTS ? ((one("sort") ?? "recent") as keyof typeof SORTS) : "recent";

  const rows = await db
    .select({
      customerName: orders.customerName,
      phone: orders.phone,
      email: orders.email,
      subtotal: orders.subtotal,
      paymentStatus: orders.paymentStatus,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt));

  const map = new Map<string, Customer>();
  for (const o of rows) {
    const key = customerKey(o.phone, o.email) || `n:${o.customerName.toLowerCase()}`;
    let c = map.get(key);
    if (!c) {
      // Rows are newest first, so the first one seen carries their latest name and contact details.
      c = { id: key, name: o.customerName, phone: o.phone, email: o.email, orders: 0, paidOrders: 0, totalPaid: 0, firstOrder: o.createdAt, lastOrder: o.createdAt };
      map.set(key, c);
    }
    c.orders += 1;
    c.email ??= o.email;
    c.phone ??= o.phone;
    c.firstOrder = o.createdAt;
    if (o.paymentStatus === "PAID") {
      c.paidOrders += 1;
      c.totalPaid += parseFloat(o.subtotal);
    }
  }

  let customers = [...map.values()];
  if (q) {
    const digits = q.replace(/\D/g, "");
    customers = customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        (digits.length >= 3 && c.phone?.replace(/\D/g, "").includes(digits))
    );
  }
  customers.sort(SORTS[sortKey].fn);

  const repeat = [...map.values()].filter((c) => c.paidOrders > 1).length;
  const sortHref = (s: string) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), sort: s })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif-display text-2xl text-soft-black">Customers</h1>
        <p className="max-w-3xl text-sm text-taupe">
          Everyone who has ordered on the website, grouped by phone number. {map.size} customer{map.size === 1 ? "" : "s"} so far,{" "}
          {repeat} of them have paid for more than one order.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form method="get" className="flex min-w-[260px] flex-1 items-center gap-2">
          <input type="hidden" name="sort" value={sortKey} />
          <span className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search name, phone or email"
              className="focus-ring h-10 w-full border border-taupe/40 bg-white pl-8 pr-2.5 text-sm"
            />
          </span>
          <button type="submit" className="focus-ring h-10 bg-burgundy px-4 text-xs uppercase tracking-label text-ivory hover:bg-burgundy-light">
            Search
          </button>
        </form>
        <div className="flex gap-1.5">
          {Object.entries(SORTS).map(([k, s]) => (
            <Link
              key={k}
              href={sortHref(k)}
              className={`focus-ring border px-3 py-2 text-xs uppercase tracking-label ${
                k === sortKey ? "border-burgundy bg-burgundy text-ivory" : "border-taupe/30 bg-white hover:border-burgundy"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      <DataTable
        rows={customers}
        emptyMessage={q ? "No customers match that search." : "No customers yet. They appear here after their first website order."}
        columns={[
          {
            header: "Customer",
            render: (c) => (
              <div className="flex flex-col">
                <span className="font-medium text-soft-black">{c.name}</span>
                <span className="text-xs text-taupe">{[c.phone, c.email].filter(Boolean).join(" · ")}</span>
              </div>
            ),
          },
          { header: "Orders", render: (c) => `${c.orders} (${c.paidOrders} paid)` },
          { header: "Total spent", render: (c) => <span className="font-medium">{formatPriceMYR(c.totalPaid)}</span> },
          { header: "First order", render: (c) => formatDateMYT(c.firstOrder) },
          { header: "Last order", render: (c) => formatDateMYT(c.lastOrder) },
          {
            header: "",
            className: "text-right",
            render: (c) => {
              const wa = customerWhatsAppUrl(c.phone);
              return (
                <span className="flex justify-end gap-3 text-xs uppercase tracking-label">
                  <Link href={`/admin/payments?q=${encodeURIComponent(c.phone || c.email || c.name)}`} className="focus-ring text-burgundy underline underline-offset-4">
                    Orders
                  </Link>
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="focus-ring text-burgundy underline underline-offset-4">
                      WhatsApp
                    </a>
                  )}
                </span>
              );
            },
          },
        ]}
      />
    </div>
  );
}
