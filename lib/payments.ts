import type { PaymentMethod } from "@/lib/validations/checkout";

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  duitnow_qr: "DuitNow QR",
  tng_qr: "TNG eWallet",
  bank_transfer: "Bank Transfer",
};

export const METHOD_DESCRIPTIONS: Record<PaymentMethod, string> = {
  duitnow_qr: "Scan with any banking or e-wallet app.",
  tng_qr: "Pay with your Touch 'n Go eWallet.",
  bank_transfer: "Transfer directly to our bank account.",
};

/**
 * KFLORÉ's own payment details, bundled with the site in /public/images/payments. They are used
 * whenever nothing has been saved under Admin → Storefront, so checkout always has them, even on
 * a fresh database. Saving different details in the admin replaces them.
 */
export const DEFAULT_PAYMENT_DETAILS = {
  duitnowQrImage: "/images/payments/duitnow-qr.jpg",
  tngQrImage: "/images/payments/tng-qr.jpg",
  bankDetails: ["Hong Leong Bank", "Account name: KESHWINI FLORIST", "Account number: 05600389298"].join("\n"),
} as const;

/** What the shop has saved under Admin → Storefront: QR image URLs and the bank details text. */
export interface ManualMethods {
  tng_qr: string | null;
  duitnow_qr: string | null;
  bank_transfer: string | null;
}
