import Image from "next/image";
import { CopyButton } from "@/components/ecommerce/copy-button";
import { PaymentBadge } from "@/components/ecommerce/payment-badge";
import { METHOD_LABELS, type ManualMethods } from "@/lib/payments";
import { formatPriceMYR } from "@/lib/utils";
import type { PaymentMethod } from "@/lib/validations/checkout";

/**
 * "Payment information" on the order page, shown after the customer places the order: the method's
 * badge, then the QR code to scan (DuitNow / TNG) or the bank account to transfer to. Until the
 * shop has saved them, the customer is told the details will be sent on WhatsApp.
 */
export function PaymentInstructions({
  method,
  amount,
  manualMethods,
  reference,
}: {
  method: PaymentMethod;
  amount: number | string;
  manualMethods: ManualMethods;
  /** Order number to quote as the payment reference. */
  reference?: string;
}) {
  const saved = manualMethods[method];
  const label = METHOD_LABELS[method];
  // The first long run of digits in the saved bank details is the account number.
  const accountNumber = method === "bank_transfer" ? saved?.match(/\d[\d -]{6,}\d/)?.[0].replace(/\D/g, "") : undefined;

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <PaymentBadge method={method} className="h-12 w-24" />

      {!saved ? (
        <p className="max-w-sm text-sm text-soft-black">
          We&rsquo;ll send you our {label} payment details on WhatsApp. Your order is confirmed once we receive your payment.
        </p>
      ) : method === "bank_transfer" ? (
        <>
          <p className="text-sm text-soft-black">
            Transfer <span className="font-semibold">{formatPriceMYR(amount)}</span> to:
          </p>
          <p className="w-full max-w-sm whitespace-pre-line border border-taupe/30 bg-white p-4 text-left text-sm leading-relaxed text-soft-black">{saved}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {accountNumber && <CopyButton text={accountNumber} label="Copy account number" />}
            <CopyButton text={Number(amount).toFixed(2)} label="Copy amount" />
            {reference && <CopyButton text={reference} label="Copy reference" />}
          </div>
          <p className="text-xs text-taupe">Transfer the exact amount{reference ? ` and use ${reference} as the reference` : ""}.</p>
        </>
      ) : (
        <>
          <div className="relative aspect-[3/4] w-72 max-w-full overflow-hidden border border-taupe/20 bg-white p-2 shadow-sm">
            <Image src={saved} alt={`${label} QR code`} fill sizes="288px" className="object-contain p-2" />
          </div>
          <p className="text-sm font-medium text-soft-black">Scan QR code and make payment of {formatPriceMYR(amount)}.</p>
          {/* Someone paying on this same phone can't scan its screen, so they save the image and open it in their app. */}
          <a href={saved} download className="focus-ring text-xs font-medium text-burgundy underline underline-offset-4">
            Paying on this phone? Save the QR image, then open it in your banking or eWallet app
          </a>
          {reference && <p className="text-xs text-taupe">Payment reference: {reference}</p>}
        </>
      )}
    </div>
  );
}
