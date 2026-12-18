import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders } from "@/lib/db/schema";
import { getContactContent, getSiteSettings } from "@/lib/db/queries";
import { METHOD_LABELS } from "@/lib/payments";
import { SITE_URL } from "@/lib/seo";
import { formatPriceMYR } from "@/lib/utils";
import { deliveryAreaName, isPickup, orderReference, orderTotals } from "@/lib/order-summary";
import type { PaymentMethod } from "@/lib/validations/checkout";
import { escapeHtml, sendEmail } from "./index";

/**
 * Order emails: the receipt the customer gets when they place an order, the "payment received"
 * email when the admin marks it paid, and notifications to the shop. Every function swallows its
 * own errors: an email problem must never break checkout or the admin.
 */

type Kind = "placed" | "paid" | "partial";

async function loadOrder(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const [contact, site] = await Promise.all([getContactContent(), getSiteSettings()]);
  return { order, items, contact, site };
}

const e = (v: string | null | undefined) => escapeHtml(v ?? "");
const row = (label: string, value: string) =>
  `<tr><td style="padding:6px 0;color:#8a7f76;font-size:13px;vertical-align:top;width:150px">${label}</td><td style="padding:6px 0;font-size:14px;color:#1f1b19">${value}</td></tr>`;

function dateLabel(d: Date | null) {
  return d ? new Date(d).toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "To be arranged";
}

function buildHtml(data: NonNullable<Awaited<ReturnType<typeof loadOrder>>>, kind: Kind) {
  const { order, items, contact, site } = data;
  const ref = orderReference(order);
  const pickup = isPickup(order);
  const totals = orderTotals(order, items);
  const link = `${SITE_URL}/checkout/confirmation/${order.id}`;
  const method = order.paymentProvider as PaymentMethod | null;
  const shopName = contact.businessName || "KFLORÉ";

  const itemRows = items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;font-size:14px;border-bottom:1px solid #eee">${i.quantity > 1 ? `${i.quantity} × ` : ""}${e(i.name)}${i.variant ? ` <span style="color:#8a7f76">(${e(i.variant)})</span>` : ""}</td><td style="padding:8px 0;font-size:14px;text-align:right;border-bottom:1px solid #eee">${formatPriceMYR(parseFloat(i.price) * i.quantity)}</td></tr>`
    )
    .join("");
  const totalRows = [
    totals.discount > 0 ? `<tr><td style="padding:4px 0;font-size:13px;color:#2f7a3b">Discount${order.discountCode ? ` (${e(order.discountCode)})` : ""}</td><td style="padding:4px 0;font-size:13px;text-align:right;color:#2f7a3b">-${formatPriceMYR(totals.discount)}</td></tr>` : "",
    !pickup ? `<tr><td style="padding:4px 0;font-size:13px">Delivery${order.deliveryArea ? ` · ${e(deliveryAreaName(order.deliveryArea))}` : ""}</td><td style="padding:4px 0;font-size:13px;text-align:right">${formatPriceMYR(totals.deliveryFee)}</td></tr>` : "",
    `<tr><td style="padding:10px 0;font-size:15px;font-weight:bold;border-top:1px solid #ccc">Total</td><td style="padding:10px 0;font-size:15px;font-weight:bold;text-align:right;border-top:1px solid #ccc">${formatPriceMYR(order.subtotal)}</td></tr>`,
  ].join("");

  const pickupBlock = order.pickupCode
    ? `<div style="margin:20px 0;padding:16px;border:1px solid #d9cfc4;background:#faf7f2;text-align:center">
         <div style="font-size:12px;letter-spacing:2px;color:#8a7f76">${pickup ? "PICKUP CODE" : "ORDER CODE"}</div>
         <div style="font-size:30px;letter-spacing:8px;font-weight:bold;color:#5a1725;margin:6px 0">${e(order.pickupCode)}</div>
         ${pickup ? `<div style="font-size:12px;color:#8a7f76">Show this code to the staff</div>` : ""}
       </div>`
    : "";

  const fulfilmentRows = pickup
    ? row("Pickup from", `${e(shopName)}<br/>${e(contact.address || "We'll send you the address on WhatsApp.").replace(/\n/g, "<br/>")}`) +
      row("Pickup date", `${dateLabel(order.deliveryDate)}${order.deliveryTimeSlot ? `, ${e(order.deliveryTimeSlot)}` : ""}`)
    : row("Deliver to", e(order.deliveryAddress).replace(/\n/g, "<br/>")) +
      row("Delivery date", `${dateLabel(order.deliveryDate)}${order.deliveryTimeSlot ? `, ${e(order.deliveryTimeSlot)}` : ""}`);

  const total = parseFloat(order.subtotal);
  const paidSoFar = Math.min(total, parseFloat(order.amountPaid ?? "0"));
  const balance = Math.round((total - paidSoFar) * 100) / 100;

  let paymentBlock = "";
  if (kind === "partial") {
    paymentBlock = `<div style="margin:20px 0;padding:16px;border:1px solid #e0c36a;background:#fdf8e8">
        <p style="margin:0 0 6px;font-size:15px;font-weight:bold">Order pending: part payment received</p>
        <p style="margin:0;font-size:14px;line-height:1.6">You have paid <strong>${formatPriceMYR(paidSoFar)}</strong> of <strong>${formatPriceMYR(total)}</strong>.
        Your order will be accepted once the full amount is paid. Please pay the remaining <strong>${formatPriceMYR(balance)}</strong>, then upload your new receipt on your order page.</p>
      </div>
      ${method === "bank_transfer" && site.paymentBankDetails ? `<p style="font-size:14px;padding:12px;border:1px dashed #c9bdb1;white-space:pre-line">${e(site.paymentBankDetails)}</p>` : ""}
      <p style="margin:18px 0"><a href="${link}" style="background:#5a1725;color:#fff;padding:12px 22px;text-decoration:none;font-size:13px;letter-spacing:1px">PAY BALANCE &amp; UPLOAD RECEIPT</a></p>`;
  } else if (kind === "placed" && order.paymentStatus === "PENDING" && method) {
    const how =
      method === "bank_transfer"
        ? site.paymentBankDetails
          ? `<p style="font-size:14px">Please transfer <strong>${formatPriceMYR(order.subtotal)}</strong> to:</p><p style="font-size:14px;padding:12px;border:1px dashed #c9bdb1;white-space:pre-line">${e(site.paymentBankDetails)}</p>`
          : `<p style="font-size:14px">We'll send our bank details on WhatsApp.</p>`
        : `<p style="font-size:14px">Please pay <strong>${formatPriceMYR(order.subtotal)}</strong> by ${e(METHOD_LABELS[method])}. Open your order page to scan or save the QR code:</p>`;
    paymentBlock = `<h3 style="font-size:16px;margin:24px 0 8px">How to pay</h3>${how}
      <p style="font-size:14px">Use <strong>${ref}</strong> as the payment reference, then upload your receipt on your order page so we can confirm your order.</p>
      <p style="margin:18px 0"><a href="${link}" style="background:#5a1725;color:#fff;padding:12px 22px;text-decoration:none;font-size:13px;letter-spacing:1px">PAY &amp; UPLOAD RECEIPT</a></p>`;
  }

  const heading =
    kind === "paid"
      ? `Payment received: order #${ref} is confirmed`
      : kind === "partial"
        ? `Order #${ref} is pending: ${formatPriceMYR(balance)} still to pay`
        : `Thank you! We've received your order #${ref}`;
  const intro =
    kind === "paid"
      ? `Hi ${e(order.customerName.split(" ")[0])}, we've received your payment of ${formatPriceMYR(order.subtotal)}. Your order is confirmed and we're preparing your flowers.`
      : kind === "partial"
        ? `Hi ${e(order.customerName.split(" ")[0])}, we've received ${formatPriceMYR(paidSoFar)} for your order. It is still pending until the full ${formatPriceMYR(total)} is paid.`
        : `Hi ${e(order.customerName.split(" ")[0])}, thank you for ordering with ${e(shopName)}. Here is your order receipt.`;

  return `<!doctype html><html><body style="margin:0;background:#f4f2ee;font-family:Helvetica,Arial,sans-serif;color:#1f1b19">
  <div style="max-width:560px;margin:0 auto;background:#fff;padding:32px">
    <div style="font-family:Georgia,serif;font-size:24px;letter-spacing:3px;text-align:center;color:#5a1725">KFLORÉ</div>
    <h2 style="font-family:Georgia,serif;font-weight:normal;font-size:20px;margin:24px 0 8px">${heading}</h2>
    <p style="font-size:14px;line-height:1.6">${intro}</p>
    ${kind === "placed" ? `<p style="font-size:14px;line-height:1.6">Your order has been successfully placed. You'll get shipping and delivery updates by email. Thank you for shopping with us online!</p>` : ""}
    ${pickupBlock}
    <table style="width:100%;border-collapse:collapse;margin:16px 0">
      ${row("Order number", `#${ref}`)}
      ${row("Payment", `${e(METHOD_LABELS[method as PaymentMethod] ?? order.paymentProvider)} · ${order.paymentStatus === "PAID" ? "Paid" : paidSoFar > 0 ? `Pending · paid ${formatPriceMYR(paidSoFar)}, balance ${formatPriceMYR(balance)}` : "Awaiting payment"}`)}
      ${fulfilmentRows}
      ${order.cardMessage ? row("Card message", e(order.cardMessage).replace(/\n/g, "<br/>")) : ""}
    </table>
    <table style="width:100%;border-collapse:collapse;margin:8px 0">${itemRows}${totalRows}</table>
    ${paymentBlock}
    <p style="font-size:13px;color:#8a7f76;margin-top:28px">This email is your receipt copy. You can also get it on WhatsApp: open <a href="${link}" style="color:#5a1725">your order page</a> and tap &ldquo;Send a copy of this receipt to my WhatsApp&rdquo;. Questions? Reply to this email or WhatsApp us${contact.whatsapp ? ` at +${e(contact.whatsapp)}` : ""}. <a href="${link}" style="color:#5a1725">View your order</a>.</p>
  </div></body></html>`;
}

/** Customer receipt + shop notification, right after checkout. */
export async function sendOrderPlacedEmails(orderId: string) {
  try {
    const data = await loadOrder(orderId);
    if (!data) return;
    const ref = orderReference(data.order);
    const html = buildHtml(data, "placed");
    const jobs: Promise<unknown>[] = [];
    if (data.order.email) {
      jobs.push(sendEmail({ to: data.order.email, subject: `Your KFLORÉ order #${ref}`, html, replyTo: data.contact.email || undefined }));
    }
    const shop = process.env.BUSINESS_EMAIL || data.contact.email;
    if (shop) {
      jobs.push(
        sendEmail({
          to: shop,
          subject: `New order #${ref} · ${data.order.customerName} · ${formatPriceMYR(data.order.subtotal)}${isPickup(data.order) ? " · PICKUP" : ""}`,
          html: html.replace(/<h2[^>]*>.*?<\/h2>/, `<h2 style="font-family:Georgia,serif;font-weight:normal">New order from ${e(data.order.customerName)} (${e(data.order.phone)})</h2>`),
        })
      );
    }
    await Promise.all(jobs);
  } catch (err) {
    console.error("[email] order placed emails failed", err);
  }
}

/** "Payment received" email to the customer when the admin marks the order paid. */
export async function sendPaymentConfirmedEmail(orderId: string) {
  try {
    const data = await loadOrder(orderId);
    if (!data?.order.email) return;
    await sendEmail({
      to: data.order.email,
      subject: `Payment received · KFLORÉ order #${orderReference(data.order)} confirmed`,
      html: buildHtml(data, "paid"),
      replyTo: data.contact.email || undefined,
    });
  } catch (err) {
    console.error("[email] payment confirmed email failed", err);
  }
}

/** Tells the shop a customer has uploaded a payment receipt to check. */
export async function sendReceiptUploadedNotification(orderId: string) {
  try {
    const data = await loadOrder(orderId);
    if (!data) return;
    const shop = process.env.BUSINESS_EMAIL || data.contact.email;
    if (!shop) return;
    const ref = orderReference(data.order);
    await sendEmail({
      to: shop,
      subject: `Receipt uploaded for order #${ref} · ${formatPriceMYR(data.order.subtotal)}`,
      html: `<p>${e(data.order.customerName)} uploaded a payment receipt for order #${ref}. They say they paid ${formatPriceMYR(data.order.receiptAmount ?? data.order.subtotal)} of ${formatPriceMYR(data.order.subtotal)}.</p>
             <p><a href="${SITE_URL}/admin/payments/${orderId}">Check the receipt and mark the order paid</a></p>`,
    });
  } catch (err) {
    console.error("[email] receipt notification failed", err);
  }
}

/** Tells the customer how much has been received and how much is still to pay. */
export async function sendPartialPaymentEmail(orderId: string) {
  try {
    const data = await loadOrder(orderId);
    if (!data?.order.email) return;
    const total = parseFloat(data.order.subtotal);
    const balance = Math.round((total - parseFloat(data.order.amountPaid)) * 100) / 100;
    await sendEmail({
      to: data.order.email,
      subject: `Order #${orderReference(data.order)} pending · ${formatPriceMYR(balance)} still to pay`,
      html: buildHtml(data, "partial"),
      replyTo: data.contact.email || undefined,
    });
  } catch (err) {
    console.error("[email] partial payment email failed", err);
  }
}
