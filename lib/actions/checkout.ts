"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders, products, productVariants } from "@/lib/db/schema";
import { checkoutSchema } from "@/lib/validations/checkout";
import { logAudit } from "./audit";
import { evaluateDiscount } from "@/lib/rewards";
import { randomInt } from "node:crypto";
import { describeDelivery, quoteDelivery } from "@/lib/delivery-zones";
import { sendOrderPlacedEmails } from "@/lib/email/order-emails";

export interface CheckoutState {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  /** The new order; the client then shows its confirmation page with the payment instructions. */
  orderId?: string;
}

function dateOrNull(v: string) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Creates an order from the cart, priced server-side, for a QR or bank-transfer payment. The
 * customer pays with their own banking/eWallet app and the admin marks the order paid by hand.
 *
 * Prices are never trusted from the client: every line is re-priced from the product/variant
 * records in the database, so a tampered cart can't change what gets charged.
 */
export async function createCheckout(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  let itemsRaw: unknown;
  try {
    itemsRaw = JSON.parse(String(formData.get("items") || "[]"));
  } catch {
    itemsRaw = [];
  }

  const parsed = checkoutSchema.safeParse({
    name: String(formData.get("name") || ""),
    phone: String(formData.get("phone") || ""),
    email: String(formData.get("email") || ""),
    fulfillment: String(formData.get("fulfillment") || "delivery"),
    deliveryAddress: String(formData.get("deliveryAddress") || ""),
    deliveryPostcode: String(formData.get("deliveryPostcode") || ""),
    deliveryZone: String(formData.get("deliveryZone") || ""),
    deliveryDate: String(formData.get("deliveryDate") || ""),
    deliveryTimeSlot: String(formData.get("deliveryTimeSlot") || ""),
    cardMessage: String(formData.get("cardMessage") || ""),
    deliveryNotes: String(formData.get("deliveryNotes") || ""),
    discountCode: String(formData.get("discountCode") || ""),
    recipientName: String(formData.get("recipientName") || ""),
    recipientPhone: String(formData.get("recipientPhone") || ""),
    anonymous: formData.get("anonymous") === "on",
    method: String(formData.get("method") || ""),
    items: itemsRaw,
  });
  if (!parsed.success) {
    return { success: false, message: "Please check the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }
  const data = parsed.data;

  // Every method is always available: when the admin hasn't saved a QR / bank detail yet,
  // the customer is told we'll send the details over WhatsApp.

  const isPickup = data.fulfillment === "pickup";
  // Delivery charge comes from the postcode table, recalculated here rather than trusted from the browser.
  // Pickup orders have no delivery charge.
  const delivery = quoteDelivery(data.deliveryPostcode ?? "", data.deliveryZone);
  if (!isPickup && !delivery.matches.length) {
    return {
      success: false,
      message: "We don't deliver to this postcode through the website yet. Please order via WhatsApp and we'll arrange delivery with you.",
      fieldErrors: { deliveryPostcode: ["Outside our delivery areas. Please order via WhatsApp."] },
    };
  }
  if (!isPickup && !delivery.zone) {
    return { success: false, message: "Please choose your delivery area.", fieldErrors: { deliveryZone: ["Please choose your area."] } };
  }
  const deliveryFee = isPickup ? 0 : delivery.zone!.fee;

  // Re-price every line from the database (ignore whatever the client thought the price was).
  const productIds = [...new Set(data.items.map((i) => i.productId))];
  const [productRows, variantRows] = await Promise.all([
    db.select().from(products).where(inArray(products.id, productIds)),
    db.select().from(productVariants).where(inArray(productVariants.productId, productIds)),
  ]);
  const productById = new Map(productRows.map((p) => [p.id, p]));

  const lines: { productId: string; name: string; variant: string | null; quantity: number; price: number }[] = [];
  for (const item of data.items) {
    const product = productById.get(item.productId);
    if (!product || product.status !== "PUBLISHED") {
      return { success: false, message: `One of the items in your cart is no longer available. Please refresh your cart and try again.` };
    }
    if (product.stockStatus === "OUT_OF_STOCK") {
      return { success: false, message: `"${product.name}" is currently sold out. Please remove it from your cart to continue.` };
    }
    let price = parseFloat(product.price);
    if (item.variant) {
      const variant = variantRows.find((v) => v.productId === product.id && v.name === item.variant);
      if (!variant) {
        return { success: false, message: `Size "${item.variant}" of "${product.name}" is no longer available. Please remove it from your cart and choose again.` };
      }
      if (variant.price) price = parseFloat(variant.price);
    }
    lines.push({ productId: product.id, name: product.name, variant: item.variant ?? null, quantity: item.quantity, price });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  if (subtotal <= 0) {
    return { success: false, message: "Your cart total must be more than RM 0.00." };
  }

  // Discount code: re-validated here (never trusted from the browser) and limited to one use per email.
  let discountAmount = 0;
  let discountCode: string | null = null;
  if (data.discountCode?.trim()) {
    const d = evaluateDiscount(data.discountCode, subtotal);
    if (!d.valid) return { success: false, message: d.message || "That discount code isn't valid.", fieldErrors: { discountCode: [d.message || "Invalid code"] } };
    if (!data.email) return { success: false, message: "Please enter your email to use a discount code.", fieldErrors: { email: ["Email is required to use a discount code."] } };
    const [used] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.discountCode, d.code), sql`lower(${orders.email}) = ${data.email.trim().toLowerCase()}`))
      .limit(1);
    if (used) return { success: false, message: "This discount code has already been used with that email.", fieldErrors: { discountCode: ["Already used."] } };
    discountAmount = d.amount;
    discountCode = d.code;
  }
  // Discounts apply to the flowers only; the delivery charge is added on top.
  const payable = subtotal - discountAmount + deliveryFee;

  // Recipient details are kept in the order notes, which the admin order page already shows.
  const notes = [
    data.recipientName && `Recipient: ${data.recipientName}`,
    data.recipientPhone && `Recipient phone: ${data.recipientPhone}`,
    data.anonymous && "SURPRISE: do not tell the recipient the sender's name",
    data.deliveryNotes,
  ]
    .filter(Boolean)
    .join("\n");

  const [order] = await db
    .insert(orders)
    .values({
      customerName: data.name,
      phone: data.phone,
      email: data.email || null,
      fulfillment: data.fulfillment,
      // A 6-digit code the customer shows when collecting; leading zeros are fine (it's text).
      pickupCode: isPickup ? String(randomInt(0, 1_000_000)).padStart(6, "0") : null,
      deliveryAddress: isPickup ? null : data.deliveryAddress,
      // The order keeps the area, postcode and charge as text; the delivery charge itself is
      // total − items + discount (see lib/order-summary.ts).
      deliveryArea: isPickup ? "Self pickup" : describeDelivery(delivery.zone!, delivery.postcode),
      deliveryDate: dateOrNull(data.deliveryDate ?? ""),
      deliveryTimeSlot: data.deliveryTimeSlot || null,
      cardMessage: data.cardMessage || null,
      notes: notes || null,
      subtotal: payable.toFixed(2),
      discountCode,
      discountAmount: discountAmount.toFixed(2),
      paymentProvider: data.method,
      paymentStatus: "PENDING",
    })
    .returning();

  await db.insert(orderItems).values(
    lines.map((l) => ({
      orderId: order.id,
      productId: l.productId,
      name: l.name,
      variant: l.variant,
      quantity: l.quantity,
      price: l.price.toFixed(2),
    }))
  );

  // No gateway: the admin confirms the payment by hand once it arrives.
  await logAudit("create", "order", order.id, `RM ${payable.toFixed(2)} via ${data.method}${isPickup ? " (pickup)" : ""}`);
  // Receipt to the customer's email and a new-order alert to the shop (no-ops if email isn't set up).
  await sendOrderPlacedEmails(order.id);
  return { success: true, orderId: order.id };
}
