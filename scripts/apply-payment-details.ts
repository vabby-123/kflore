/**
 * Saves KFLORÉ's DuitNow QR, Touch 'n Go QR and Hong Leong Bank details (lib/payments.ts) as the
 * payment details shown at checkout, replacing whatever was saved under Admin → Storefront before.
 * The QR images ship with the site in /public/images/payments, so they survive every deploy.
 * Safe to run more than once.
 *
 *   npx tsx scripts/apply-payment-details.ts
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { siteSettings } from "../lib/db/schema";
import { DEFAULT_PAYMENT_DETAILS as D } from "../lib/payments";

async function main() {
  await db.insert(siteSettings).values({ id: "site" }).onConflictDoNothing();
  const [before] = await db.select().from(siteSettings).where(eq(siteSettings.id, "site"));
  console.log("Before:", { duitnow: before.paymentDuitnowQrImage, tng: before.paymentTngQrImage, bank: before.paymentBankDetails });

  await db
    .update(siteSettings)
    .set({ paymentDuitnowQrImage: D.duitnowQrImage, paymentTngQrImage: D.tngQrImage, paymentBankDetails: D.bankDetails, updatedAt: new Date() })
    .where(eq(siteSettings.id, "site"));

  console.log("Saved:", { duitnow: D.duitnowQrImage, tng: D.tngQrImage, bank: D.bankDetails });
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
