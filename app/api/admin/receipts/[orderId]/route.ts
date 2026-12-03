import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { readReceipt } from "@/lib/storage/receipts";

export const dynamic = "force-dynamic";

/** Shows an order's uploaded payment receipt to signed-in staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const session = await auth();
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const { orderId } = await params;
  const [order] = await db.select({ receiptFile: orders.receiptFile }).from(orders).where(eq(orders.id, orderId));
  if (!order?.receiptFile) return new Response("No receipt uploaded", { status: 404 });

  const file = await readReceipt(order.receiptFile);
  if (!file) return new Response("Receipt file is missing", { status: 404 });

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `inline; filename="receipt-${orderId.slice(0, 8)}.${order.receiptFile.split(".").pop()}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
