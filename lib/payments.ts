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

/** What the shop has saved under Admin → Storefront: QR image URLs and the bank details text. */
export interface ManualMethods {
  tng_qr: string | null;
  duitnow_qr: string | null;
  bank_transfer: string | null;
}
