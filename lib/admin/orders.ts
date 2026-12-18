import { and, eq, gte, ilike, isNotNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { orders } from "@/lib/db/schema";
import { addDays, isValidYmd, startOfDayMYT } from "./time";

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "CANCELLED"] as const;
export const FULFILLMENT_STATUSES = ["NEW", "CONTACTED", "CONFIRMED", "COMPLETED", "CANCELLED"] as const;

export const ORDER_METHOD_LABELS: Record<string, string> = {
  duitnow_qr: "DuitNow QR",
  tng_qr: "TNG QR",
  bank_transfer: "Bank Transfer",
};

export const PAYMENT_BADGE: Record<string, "gold" | "burgundy" | "muted" | "rose"> = {
  PAID: "gold",
  PENDING: "muted",
  FAILED: "burgundy",
  CANCELLED: "burgundy",
};

export const FULFILLMENT_BADGE: Record<string, "gold" | "burgundy" | "muted" | "rose" | "solid"> = {
  NEW: "rose",
  CONTACTED: "muted",
  CONFIRMED: "gold",
  COMPLETED: "solid",
  CANCELLED: "burgundy",
};

export interface OrderFilters {
  q?: string;
  payment?: string;
  status?: string;
  method?: string;
  from?: string;
  to?: string;
  /** Shortcut: payments still waiting for the admin to confirm. */
  view?: string;
}

type RawParams = Record<string, string | string[] | undefined>;

export function parseOrderFilters(params: RawParams | URLSearchParams): OrderFilters {
  const get = (key: string) => {
    const v = params instanceof URLSearchParams ? params.get(key) : params[key];
    const s = Array.isArray(v) ? v[0] : v;
    return s?.trim() || undefined;
  };
  return {
    q: get("q"),
    payment: get("payment"),
    status: get("status"),
    method: get("method"),
    from: get("from"),
    to: get("to"),
    view: get("view"),
  };
}

/** Builds the WHERE clause for the orders list and its CSV export, from the same filters. */
export function orderWhere(f: OrderFilters): SQL | undefined {
  const conds: SQL[] = [];

  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, "\\$&")}%`;
    const digits = f.q.replace(/\D/g, "");
    const parts = [
      ilike(orders.customerName, like),
      ilike(orders.email, like),
      ilike(orders.phone, like),
      ilike(orders.id, `${f.q.toLowerCase().replace(/[%_\\]/g, "\\$&")}%`),
      ...(digits.length >= 4 ? [sql`${orders.orderNumber}::text like ${`${digits.replace(/^0+/, "")}%`}`] : []),
      ilike(orders.deliveryAddress, like),
      eq(orders.pickupCode, f.q.trim()),
    ];
    // Phone numbers are typed many ways (012-345 6789, +6012…), so also match on the digits alone.
    // Compare digits only, ignoring the leading 0 / 60 so "012…", "+6012…" and "12…" all match.
    const core = digits.replace(/^60/, "").replace(/^0/, "");
    if (core.length >= 4) parts.push(sql`regexp_replace(coalesce(${orders.phone}, ''), '[^0-9]', '', 'g') like ${`%${core}%`}`);
    conds.push(or(...parts)!);
  }

  if (f.view === "to-confirm") {
    conds.push(eq(orders.paymentStatus, "PENDING"), ne(orders.status, "CANCELLED"));
  }
  if (f.view === "receipt") {
    conds.push(eq(orders.paymentStatus, "PENDING"), isNotNull(orders.receiptUploadedAt), ne(orders.status, "CANCELLED"));
  }
  if (f.view === "pickup") conds.push(eq(orders.fulfillment, "pickup"));
  if (f.payment && (PAYMENT_STATUSES as readonly string[]).includes(f.payment)) {
    conds.push(eq(orders.paymentStatus, f.payment as (typeof PAYMENT_STATUSES)[number]));
  }
  if (f.status && (FULFILLMENT_STATUSES as readonly string[]).includes(f.status)) {
    conds.push(eq(orders.status, f.status as (typeof FULFILLMENT_STATUSES)[number]));
  }
  if (f.method && f.method in ORDER_METHOD_LABELS) conds.push(eq(orders.paymentProvider, f.method));
  if (isValidYmd(f.from)) conds.push(gte(orders.createdAt, startOfDayMYT(f.from)));
  if (isValidYmd(f.to)) conds.push(lt(orders.createdAt, startOfDayMYT(addDays(f.to, 1))));

  return conds.length ? and(...conds) : undefined;
}

/** Order references shown to staff and customers: the first 8 characters of the id. */
export function orderRef(order: { id: string; orderNumber?: number | null }): string {
  return order.orderNumber ? String(order.orderNumber) : order.id.slice(0, 8).toUpperCase();
}

/** Groups orders from the same person: by phone digits (Malaysian 0 / 60 prefixes unified), else by email. */
export function customerKey(phone: string | null, email: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length >= 7) return `p:${digits.replace(/^60/, "0").replace(/^(?!0)/, "0")}`;
  if (email) return `e:${email.trim().toLowerCase()}`;
  return "";
}

/** wa.me link for messaging a customer from the admin panel. */
export function customerWhatsAppUrl(phone: string | null): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 7) return null;
  const intl = digits.startsWith("60") ? digits : digits.startsWith("0") ? `6${digits}` : `60${digits}`;
  return `https://wa.me/${intl}`;
}
