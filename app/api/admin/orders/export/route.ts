import { desc, inArray } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { orderItems, orders } from "@/lib/db/schema";
import { ORDER_METHOD_LABELS, orderRef, orderWhere, parseOrderFilters } from "@/lib/admin/orders";
import { deliveryYmd, formatDateTimeMYT, todayMYT } from "@/lib/admin/time";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from running a cell as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^\+?[\d\s-]+$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Downloads the orders matching the same filters as /admin/payments, as a CSV for Excel / Google Sheets. */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const filters = parseOrderFilters(new URL(request.url).searchParams);
  const rows = await db.select().from(orders).where(orderWhere(filters)).orderBy(desc(orders.createdAt)).limit(10000);

  const items = rows.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, rows.map((r) => r.id)))
    : [];
  const itemsByOrder = new Map<string, string[]>();
  for (const i of items) {
    const list = itemsByOrder.get(i.orderId) ?? [];
    list.push(`${i.quantity} x ${i.name}${i.variant ? ` (${i.variant})` : ""}`);
    itemsByOrder.set(i.orderId, list);
  }

  const header = [
    "Order",
    "Ordered at (MYT)",
    "Customer",
    "Phone",
    "Email",
    "Items",
    "Discount code",
    "Discount (RM)",
    "Total (RM)",
    "Payment method",
    "Payment status",
    "Paid at (MYT)",
    "Fulfillment status",
    "Delivery / pickup",
    "Pickup code",
    "Receipt uploaded",
    "Delivery date",
    "Time slot",
    "Area",
    "Address",
    "Card message",
    "Notes",
  ];
  const lines = rows.map((o) =>
    [
      orderRef(o.id),
      formatDateTimeMYT(o.createdAt),
      o.customerName,
      o.phone,
      o.email,
      (itemsByOrder.get(o.id) ?? []).join("; "),
      o.discountCode,
      o.discountAmount,
      o.subtotal,
      ORDER_METHOD_LABELS[o.paymentProvider ?? ""] ?? o.paymentProvider,
      o.paymentStatus,
      o.paidAt ? formatDateTimeMYT(o.paidAt) : "",
      o.status,
      o.fulfillment === "pickup" ? "Pickup" : "Delivery",
      o.pickupCode,
      o.receiptUploadedAt ? formatDateTimeMYT(o.receiptUploadedAt) : "",
      o.deliveryDate ? deliveryYmd(o.deliveryDate) : "",
      o.deliveryTimeSlot,
      o.deliveryArea,
      o.deliveryAddress,
      o.cardMessage,
      o.notes,
    ]
      .map(csvCell)
      .join(",")
  );

  // The BOM makes Excel read the file as UTF-8 (names with accents, "KFLORÉ").
  const body = "﻿" + [header.join(","), ...lines].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kflore-orders-${todayMYT()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
