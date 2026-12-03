import Link from "next/link";
import { Download, Search } from "lucide-react";
import { FULFILLMENT_STATUSES, ORDER_METHOD_LABELS, PAYMENT_STATUSES, type OrderFilters } from "@/lib/admin/orders";

const field = "focus-ring h-10 border border-taupe/40 bg-white px-2.5 text-sm text-soft-black";

/** GET form: filters live in the URL, so a filtered view can be bookmarked, shared or exported. */
export function OrderFiltersBar({ filters, exportHref }: { filters: OrderFilters; exportHref: string }) {
  const tabs = [
    { label: "All", href: "/admin/payments", active: !filters.view && !filters.payment && !filters.status },
    { label: "To confirm", href: "/admin/payments?view=to-confirm", active: filters.view === "to-confirm" },
    { label: "Receipt uploaded", href: "/admin/payments?view=receipt", active: filters.view === "receipt" },
    { label: "Pickups", href: "/admin/payments?view=pickup", active: filters.view === "pickup" },
    { label: "New", href: "/admin/payments?status=NEW", active: filters.status === "NEW" && !filters.view },
    { label: "Paid", href: "/admin/payments?payment=PAID", active: filters.payment === "PAID" && !filters.view },
    { label: "Completed", href: "/admin/payments?status=COMPLETED", active: filters.status === "COMPLETED" && !filters.view },
  ];

  return (
    <div className="flex flex-col gap-3">
      <nav className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={`focus-ring border px-3 py-1.5 text-xs uppercase tracking-label ${
              t.active ? "border-burgundy bg-burgundy text-ivory" : "border-taupe/30 bg-white text-soft-black hover:border-burgundy"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <form method="get" action="/admin/payments" className="flex flex-wrap items-end gap-2 border border-taupe/15 bg-white p-3">
        {filters.view && <input type="hidden" name="view" value={filters.view} />}
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          Search
          <span className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
            <input name="q" defaultValue={filters.q} placeholder="Name, phone, email, address, order # or pickup code" className={`${field} w-full pl-8`} />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          Payment
          <select name="payment" defaultValue={filters.payment ?? ""} className={field}>
            <option value="">Any</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          Fulfillment
          <select name="status" defaultValue={filters.status ?? ""} className={field}>
            <option value="">Any</option>
            {FULFILLMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          Method
          <select name="method" defaultValue={filters.method ?? ""} className={field}>
            <option value="">Any</option>
            {Object.entries(ORDER_METHOD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          Ordered from
          <input type="date" name="from" defaultValue={filters.from} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-[10px] uppercase tracking-label text-taupe">
          to
          <input type="date" name="to" defaultValue={filters.to} className={field} />
        </label>
        <button type="submit" className="focus-ring h-10 bg-burgundy px-4 text-xs uppercase tracking-label text-ivory hover:bg-burgundy-light">
          Apply
        </button>
        <Link href="/admin/payments" className="focus-ring flex h-10 items-center px-2 text-xs uppercase tracking-label text-taupe hover:text-burgundy">
          Clear
        </Link>
        <a
          href={exportHref}
          className="focus-ring ml-auto flex h-10 items-center gap-1.5 border border-taupe/40 px-3 text-xs uppercase tracking-label text-soft-black hover:border-burgundy"
        >
          <Download className="h-4 w-4" /> Export CSV
        </a>
      </form>
    </div>
  );
}
