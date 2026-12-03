import { z } from "zod";

export const checkoutItemSchema = z.object({
  productId: z.string().min(1),
  variant: z.string().optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(50),
});

/** Fixed delivery windows — kept as plain labels (not an enum) so they're easy to adjust later. */
export const DELIVERY_TIME_SLOTS = [
  "Morning (10am – 12pm)",
  "Afternoon (2pm – 5pm)",
  "Evening (6pm – 8pm)",
] as const;

/** Today's date (yyyy-mm-dd) in the shop's time zone, wherever the code runs. */
export function shopToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
}

/** Same-day orders can't be delivered in the morning slot. */
export function availableTimeSlots(date: string): readonly string[] {
  return date && date === shopToday() ? DELIVERY_TIME_SLOTS.filter((s) => !s.startsWith("Morning")) : DELIVERY_TIME_SLOTS;
}

/** Customers pay by QR or bank transfer; the admin confirms each payment by hand. */
export const PAYMENT_METHODS = ["duitnow_qr", "tng_qr", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FULFILLMENT_OPTIONS = ["delivery", "pickup"] as const;
export type Fulfillment = (typeof FULFILLMENT_OPTIONS)[number];

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z.string().trim().min(6, "Please enter a valid phone number").max(30),
  email: z.string().trim().max(255).optional().or(z.literal("")),
  fulfillment: z.enum(FULFILLMENT_OPTIONS).default("delivery"),
  // Address and postcode are only needed for delivery; checked in the refine below.
  deliveryAddress: z.string().trim().max(500).optional().or(z.literal("")),
  deliveryPostcode: z.string().trim().max(10).optional().or(z.literal("")),
  /** Only needed when the postcode covers areas with different delivery charges. */
  deliveryZone: z.string().max(60).optional().or(z.literal("")),
  deliveryDate: z.string().min(1, "Please select a date"),
  deliveryTimeSlot: z.string().max(60).optional().or(z.literal("")),
  cardMessage: z.string().trim().max(300).optional().or(z.literal("")),
  deliveryNotes: z.string().trim().max(300).optional().or(z.literal("")),
  recipientName: z.string().trim().max(120).optional().or(z.literal("")),
  recipientPhone: z.string().trim().max(30).optional().or(z.literal("")),
  anonymous: z.boolean().optional(),
  discountCode: z.string().trim().max(40).optional().or(z.literal("")),
  method: z.enum(PAYMENT_METHODS, { message: "Please select a payment method" }),
  items: z.array(checkoutItemSchema).min(1, "Your cart is empty"),
}).superRefine((d, ctx) => {
  if (d.fulfillment !== "delivery") return;
  if ((d.deliveryAddress ?? "").length < 10) {
    ctx.addIssue({ code: "custom", path: ["deliveryAddress"], message: "Please enter a full delivery address" });
  }
  if (!/^\d{5}$/.test(d.deliveryPostcode ?? "")) {
    ctx.addIssue({ code: "custom", path: ["deliveryPostcode"], message: "Please enter the 5-digit postcode of the delivery address" });
  }
}).refine((d) => !d.deliveryTimeSlot || availableTimeSlots(d.deliveryDate).includes(d.deliveryTimeSlot), {
  message: "That time isn't available for the chosen date. Please pick another.",
  path: ["deliveryTimeSlot"],
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
