/**
 * Date helpers for the admin panel. The shop works in Malaysia time (UTC+8, no daylight saving),
 * while the server may run in UTC, so "today" is always worked out in MYT explicitly.
 *
 * - `createdAt` / `paidAt` are real instants: show them in MYT.
 * - `deliveryDate` is a calendar date the customer picked, stored as UTC midnight of that date:
 *   read it with UTC so it never shifts a day.
 */
export const SHOP_TZ = "Asia/Kuala_Lumpur";
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Today's calendar date in Malaysia, as YYYY-MM-DD. */
export function todayMYT(): string {
  return new Date(Date.now() + MYT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The instant a Malaysian calendar day starts, for comparing against `createdAt` / `paidAt`. */
export function startOfDayMYT(ymd: string): Date {
  return new Date(new Date(`${ymd}T00:00:00Z`).getTime() - MYT_OFFSET_MS);
}

/** The stored value of a delivery date (UTC midnight of that calendar date). */
export function deliveryDateValue(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

/** Monday of the week containing `ymd`. */
export function startOfWeek(ymd: string): string {
  const day = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(ymd, -((day + 6) % 7));
}

export function isValidYmd(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime());
}

export function formatDateTimeMYT(value: Date | string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-MY", {
    timeZone: SHOP_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDateMYT(value: Date | string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-MY", { timeZone: SHOP_TZ, day: "numeric", month: "short", year: "numeric" });
}

export function formatDeliveryDay(value: Date | string | null | undefined, opts: { weekday?: boolean } = {}): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-MY", {
    timeZone: "UTC",
    weekday: opts.weekday ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** YYYY-MM-DD of a stored delivery date. */
export function deliveryYmd(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}
