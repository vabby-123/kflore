/**
 * Gives a photo from /public/images/photos to every collection and category that has none (or still
 * shows a placeholder drawing). Pictures chosen in the admin are left alone. Safe to run more than once.
 *
 *   npx tsx scripts/apply-images.ts
 *
 * "baskets" and "gift-sets" are skipped on purpose: there is no photo of either yet.
 */
import "dotenv/config";
import { and, eq, isNull, like, or } from "drizzle-orm";
import { db } from "../lib/db";
import { categories, collections } from "../lib/db/schema";

const photo = (file: string) => `/images/photos/${file}.jpg`;

/** collection slug -> photo */
const COLLECTIONS: Record<string, string> = {
  romantic: "photo-16",
  "demure-elegant": "photo-42",
  "bold-vibrant": "photo-13",
  "light-playful": "photo-12",
  "sultry-moody": "photo-24",
  roses: "photo-36",
  peonies: "photo-15",
  lilies: "photo-43",
  tulips: "photo-20",
  orchids: "photo-41",
  hydrangeas: "our-story-bouquet",
  ranunculus: "photo-21",
  vases: "photo-18",
  congratulations: "photo-06",
  "for-him": "photo-01",
  "just-because": "photo-39",
};

/** category slug -> photo */
const CATEGORIES: Record<string, string> = {
  "hand-bouquets": "photo-25",
  "flower-boxes": "photo-26",
  "graduation-bouquets": "photo-13",
  "birthday-flowers": "photo-21",
  "anniversary-flowers": "photo-32",
  "sympathy-flowers": "photo-43",
  "wedding-flowers": "photo-41",
  "grand-opening-stands": "photo-06",
};

async function main() {
  let filled = 0;
  for (const [slug, file] of Object.entries(COLLECTIONS)) {
    const rows = await db
      .update(collections)
      .set({ image: photo(file) })
      .where(and(eq(collections.slug, slug), or(isNull(collections.image), eq(collections.image, ""), like(collections.image, "/images/placeholders/%"))))
      .returning({ id: collections.id });
    filled += rows.length;
  }
  for (const [slug, file] of Object.entries(CATEGORIES)) {
    const rows = await db
      .update(categories)
      .set({ image: photo(file) })
      .where(and(eq(categories.slug, slug), or(isNull(categories.image), eq(categories.image, ""), like(categories.image, "/images/placeholders/%"))))
      .returning({ id: categories.id });
    filled += rows.length;
  }
  console.log(`Pictures added: ${filled}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
