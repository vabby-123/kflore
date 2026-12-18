import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Mail, MapPin, XCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getContactContent, getOrderForConfirmation, getSiteSettings } from "@/lib/db/queries";
import { PaymentInstructions } from "@/components/ecommerce/payment-instructions";
import { ReceiptUpload } from "@/components/website/receipt-upload";
import { METHOD_LABELS } from "@/lib/payments";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { formatPriceMYR } from "@/lib/utils";
import { SITE_URL, buildMetadata } from "@/lib/seo";
import { isEmailConfigured } from "@/lib/email";
import { deliveryAreaName, isPickup, orderReference, orderTotals } from "@/lib/order-summary";

export const metadata = buildMetadata({ title: "Order Confirmation", description: "Your KFLORÉ order status.", path: "/checkout/confirmation" });
export const dynamic = "force-dynamic";

function formatDay(d: Date | null) {
  return d ? new Date(d).toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }) : null;
}

export default async function OrderConfirmationPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const [order, contact, site] = await Promise.all([getOrderForConfirmation(orderId), getContactContent(), getSiteSettings()]);
  if (!order) notFound();

  const reference = orderReference(order);
  const pickup = isPickup(order);
  const totals = orderTotals(order, order.items);
  const firstName = order.customerName.split(" ")[0];
  const shopName = contact.businessName || "KFLORÉ";
  const whatsappNumber = contact.whatsapp || process.env.WHATSAPP_NUMBER || "601160515983";
  const manualMethods = {
    tng_qr: site.paymentTngQrImage,
    duitnow_qr: site.paymentDuitnowQrImage,
    bank_transfer: site.paymentBankDetails,
  };
  const manualMethod = (Object.keys(manualMethods) as (keyof typeof manualMethods)[]).find((m) => m === order.paymentProvider);
  const cancelled = order.status === "CANCELLED" || order.paymentStatus === "CANCELLED" || order.paymentStatus === "FAILED";
  const awaitingPayment = order.paymentStatus === "PENDING" && !cancelled;
  const day = formatDay(order.deliveryDate);
  const total = parseFloat(order.subtotal);
  const paidSoFar = order.paymentStatus === "PAID" ? total : Math.min(total, parseFloat(order.amountPaid));
  const balance = Math.round((total - paidSoFar) * 100) / 100;
  const partlyPaid = awaitingPayment && paidSoFar > 0;

  const receiptHref = buildWhatsAppUrl(
    whatsappNumber,
    `Hi ${shopName}, here is my payment receipt for order #${reference} (${partlyPaid ? `balance ${formatPriceMYR(balance)}` : formatPriceMYR(order.subtotal)}${manualMethod ? `, ${METHOD_LABELS[manualMethod]}` : ""}).`
  );
  const askHref = buildWhatsAppUrl(whatsappNumber, `Hi ${shopName}, I'd like to check on my order #${reference}.`);
  const ownCopyHref = order.phone
    ? buildWhatsAppUrl(
        order.phone.replace(/\D/g, "").replace(/^0/, "60"),
        [
          `${shopName} order #${reference}`,
          ...order.items.map((i) => `${i.quantity > 1 ? `${i.quantity} x ` : ""}${i.name}${i.variant ? ` (${i.variant})` : ""}`),
          `Total: ${formatPriceMYR(order.subtotal)}`,
          paidSoFar >= total ? "Paid in full, thank you!" : paidSoFar > 0 ? `Pending: paid ${formatPriceMYR(paidSoFar)}, balance ${formatPriceMYR(balance)}` : "Awaiting payment",
          order.pickupCode ? `${pickup ? "Pickup" : "Order"} code: ${order.pickupCode}` : "",
          `${SITE_URL}/checkout/confirmation/${order.id}`,
        ]
          .filter(Boolean)
          .join("\n")
      )
    : askHref;

  return (
    <div className="container-kflore page-section">
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_340px]">
        {/* ---- Main column ---- */}
        <div className="flex flex-col gap-8">
          <div className="flex flex-col items-center gap-4 text-center">
            {cancelled ? (
              <XCircle className="h-12 w-12 text-burgundy" aria-hidden="true" />
            ) : order.paymentStatus === "PAID" ? (
              <CheckCircle2 className="h-12 w-12 text-green-700" aria-hidden="true" />
            ) : (
              <Clock className="h-12 w-12 text-burgundy" aria-hidden="true" />
            )}
            <h1 className="font-serif-display text-3xl leading-[1.15] sm:text-4xl">
              {cancelled
                ? `Order #${reference} cancelled`
                : order.paymentStatus === "PAID"
                  ? `Thank you, ${firstName}! Order #${reference} is confirmed.`
                  : partlyPaid
                    ? `Order #${reference} is pending`
                    : `Thank you, ${firstName}! Your order #${reference} is placed.`}
            </h1>
            <p className="max-w-md text-sm text-taupe">
              {cancelled
                ? "This order has been cancelled. Please contact us on WhatsApp if you have any questions."
                : order.paymentStatus === "PAID"
                  ? "We've received your payment and we're preparing your flowers."
                  : partlyPaid
                  ? `You paid ${formatPriceMYR(paidSoFar)} of ${formatPriceMYR(total)}. Your order will be accepted after you pay the full amount. Please pay the remaining ${formatPriceMYR(balance)} below and upload your new receipt.`
                  : "Please complete your payment below and upload your receipt. We'll confirm your order as soon as we've checked it."}
            </p>
            {order.email && isEmailConfigured() && !cancelled && (
              <p className="flex items-center gap-1.5 text-xs text-taupe">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> A copy of this receipt was sent to {order.email}. You can also get it on WhatsApp below.
              </p>
            )}
          </div>

          {!cancelled && (
            <p className="mx-auto max-w-md text-center text-sm text-taupe">
              Your order has been successfully placed. You&rsquo;ll get shipping and delivery updates by email. Thank you for shopping with us online!
            </p>
          )}

          {!cancelled && order.pickupCode && (
            <section className="flex flex-col items-center gap-2 border-y border-taupe/20 py-6 text-center">
              <h2 className="text-sm font-medium uppercase tracking-label text-soft-black">{pickup ? "Pickup code" : "Order code"}</h2>
              <div className="flex gap-1.5" aria-label={`${pickup ? "Pickup" : "Order"} code ${order.pickupCode.split("").join(" ")}`}>
                {order.pickupCode.split("").map((digit, i) => (
                  <span key={i} className="flex h-11 w-9 items-center justify-center border border-taupe/40 bg-white text-lg font-semibold text-soft-black">
                    {digit}
                  </span>
                ))}
              </div>
              {pickup && <p className="text-xs text-taupe">Show this code to the staff</p>}
            </section>
          )}

          {pickup && !cancelled && (
            <section className="flex flex-col items-center gap-5 border-b border-taupe/20 pb-6 text-center">
              <div className="flex flex-col items-center gap-1 text-sm">
                <h2 className="text-sm font-medium uppercase tracking-label text-soft-black">Pickup info</h2>
                <span className="font-medium text-soft-black">{shopName}</span>
                {contact.address ? (
                  <span className="whitespace-pre-line text-taupe">{contact.address}</span>
                ) : (
                  <span className="text-taupe">We&rsquo;ll send you our address on WhatsApp.</span>
                )}
                {day && (
                  <span className="mt-1 text-soft-black">
                    {day}
                    {order.deliveryTimeSlot ? `, ${order.deliveryTimeSlot}` : ""}
                  </span>
                )}
                {contact.googleMapsUrl && (
                  <a href={contact.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="focus-ring mt-1 flex items-center gap-1 text-xs text-burgundy underline underline-offset-4">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Open in Google Maps
                  </a>
                )}
              </div>
            </section>
          )}

          {awaitingPayment && (
            <>
              <div className="flex items-center justify-between bg-ivory px-5 py-4">
                <span className="text-sm text-taupe">{partlyPaid ? "Balance to pay" : "Payment due"}</span>
                <span className="text-2xl font-semibold text-soft-black">{formatPriceMYR(balance)}</span>
              </div>
              {partlyPaid && (
                <p className="border border-gold/50 bg-gold/10 p-4 text-sm text-soft-black">
                  <strong>Order pending.</strong> You&rsquo;ve paid {formatPriceMYR(paidSoFar)} of {formatPriceMYR(total)}. Once the remaining {formatPriceMYR(balance)} is paid, your order will be accepted.
                </p>
              )}

              {manualMethod && (
                <section className="flex flex-col gap-4 border-b border-taupe/20 pb-8">
                  <h2 className="font-serif-display text-lg text-soft-black">Payment information</h2>
                  <PaymentInstructions method={manualMethod} amount={balance.toFixed(2)} manualMethods={manualMethods} reference={reference} />
                </section>
              )}

              <section className="flex flex-col gap-4">
                <ReceiptUpload orderId={order.id} balance={balance} uploadedAt={order.receiptUploadedAt ? new Date(order.receiptUploadedAt).toISOString() : null} />
                <a href={receiptHref} target="_blank" rel="noopener noreferrer" className="focus-ring w-fit text-xs text-taupe underline underline-offset-4 hover:text-burgundy">
                  Or send your receipt to us on WhatsApp
                </a>
              </section>
            </>
          )}

          <section className="grid gap-6 border-t border-taupe/20 pt-6 text-sm sm:grid-cols-2">
            {!pickup && (
              <div className="flex flex-col gap-0.5">
                <h2 className="mb-1 font-medium text-soft-black">Shipping address</h2>
                {order.deliveryAddress && <span className="whitespace-pre-line text-taupe">{order.deliveryAddress}</span>}
                {day && (
                  <span className="mt-1 text-soft-black">
                    {day}
                    {order.deliveryTimeSlot ? `, ${order.deliveryTimeSlot}` : ""}
                  </span>
                )}
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              <h2 className="mb-1 font-medium text-soft-black">Customer details</h2>
              <span className="text-taupe">{order.customerName}</span>
              {order.phone && <span className="text-taupe">{order.phone}</span>}
              {order.email && <span className="text-taupe">{order.email}</span>}
            </div>
          </section>

          {!cancelled && (
            <a href={ownCopyHref} target="_blank" rel="noopener noreferrer" className="focus-ring w-fit self-center text-xs text-burgundy underline underline-offset-4">
              Send a copy of this receipt to my WhatsApp
            </a>
          )}

          <div className="flex flex-wrap gap-3">
            <Link href="/shop" className={buttonVariants({ variant: "secondary" })}>
              Continue shopping
            </Link>
            <a href={askHref} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
              Message us on WhatsApp
            </a>
          </div>
        </div>

        {/* ---- Order summary ---- */}
        <aside className="flex h-fit flex-col gap-3 border border-taupe/15 bg-white p-5 text-sm">
          <h2 className="font-serif-display text-lg">Order #{reference}</h2>
          <ul className="flex flex-col divide-y divide-taupe/10">
            {order.items.map((item, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-2.5">
                <span>
                  {item.quantity > 1 ? `${item.quantity} × ` : ""}{item.name}
                  {item.variant && <span className="block text-xs text-taupe">Size: {item.variant}</span>}
                </span>
                <span className="shrink-0">{formatPriceMYR(parseFloat(item.price) * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1.5 border-t border-taupe/20 pt-3">
            <div className="flex justify-between">
              <span className="text-taupe">Subtotal ({order.items.reduce((n, i) => n + i.quantity, 0)} item(s))</span>
              <span>{formatPriceMYR(totals.itemsTotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
                <span>-{formatPriceMYR(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-taupe">{pickup ? "Self pickup" : `Delivery${order.deliveryArea ? ` · ${deliveryAreaName(order.deliveryArea)}` : ""}`}</span>
              <span>{pickup ? "Free" : formatPriceMYR(totals.deliveryFee)}</span>
            </div>
          </div>
          <div className="flex justify-between border-t border-taupe/20 pt-3 text-base font-medium">
            <span>Total payment</span>
            <span>{formatPriceMYR(order.subtotal)}</span>
          </div>
          {partlyPaid && (
            <>
              <div className="flex justify-between text-green-700">
                <span>Paid so far</span>
                <span>{formatPriceMYR(paidSoFar)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Balance to pay</span>
                <span>{formatPriceMYR(balance)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between text-xs text-taupe">
            <span>Payment</span>
            <span>
              {manualMethod ? METHOD_LABELS[manualMethod] : "—"} · {order.paymentStatus === "PAID" ? "Paid" : cancelled ? "Cancelled" : partlyPaid ? "Part paid · pending" : "Awaiting payment"}
            </span>
          </div>
          {order.cardMessage && (
            <div className="flex flex-col gap-1 border-t border-taupe/20 pt-3">
              <span className="text-xs uppercase tracking-label text-taupe">Card message</span>
              <span className="whitespace-pre-line italic">{order.cardMessage}</span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
