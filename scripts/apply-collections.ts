/**
 * Lists the existing designs in every collection they genuinely fit (a design can sit in several).
 * Only adds links; nothing is removed. Safe to run more than once.
 *
 *   npx tsx scripts/apply-collections.ts
 *
 * Collections for a single flower or format (tulips, baskets, gift sets...) stay small until there
 * are real designs for them.
 */
import "dotenv/config";
import { db } from "../lib/db";
import { collections, productCollections, products } from "../lib/db/schema";

/** collection slug -> product slugs, separated by spaces */
const MEMBERS: Record<string, string> = {
  "hand-bouquets": "autumn-sunflower blush-garden burgundy-romance lavender-dream serene-blue sunrise-tulips anniversary-collection graduation-bloom citrus-blossom wedding-cascade",
  "graduation-bouquets": "graduation-bloom autumn-sunflower sunflower-hat-box citrus-blossom lavender-dream serene-blue timeless-ivory blush-garden sunrise-tulips rose-luxe-box",
  "birthday-flowers": "citrus-blossom blush-garden lavender-dream sunrise-tulips autumn-sunflower sunflower-hat-box peony-garden-vase serene-blue rose-luxe-box anniversary-collection",
  "anniversary-flowers": "anniversary-collection rose-luxe-box burgundy-romance blush-garden peony-garden-vase timeless-ivory lavender-dream sunrise-tulips serene-blue citrus-blossom",
  "sympathy-flowers": "sympathy-white-lily timeless-ivory serene-blue",
  "wedding-flowers": "wedding-cascade bridal-wrist-corsage calla-boutonniere timeless-ivory blush-garden",
  romantic: "anniversary-collection blush-garden burgundy-romance rose-luxe-box peony-garden-vase sunrise-tulips lavender-dream wedding-cascade timeless-ivory",
  "demure-elegant": "timeless-ivory serene-blue sympathy-white-lily wedding-cascade blush-garden calla-boutonniere sunrise-tulips",
  "bold-vibrant": "graduation-bloom grand-opening-stand autumn-sunflower sunflower-hat-box burgundy-romance rose-luxe-box citrus-blossom",
  "light-playful": "citrus-blossom sunrise-tulips autumn-sunflower sunflower-hat-box serene-blue lavender-dream graduation-bloom blush-garden",
  "sultry-moody": "burgundy-romance rose-luxe-box",
  roses: "anniversary-collection blush-garden burgundy-romance graduation-bloom rose-luxe-box timeless-ivory wedding-cascade autumn-sunflower lavender-dream serene-blue sunflower-hat-box bridal-wrist-corsage",
  peonies: "anniversary-collection wedding-cascade peony-garden-vase",
  lilies: "sympathy-white-lily calla-boutonniere",
  tulips: "sunrise-tulips",
  orchids: "citrus-blossom",
  ranunculus: "citrus-blossom",
  vases: "peony-garden-vase",
  congratulations: "timeless-ivory graduation-bloom grand-opening-stand autumn-sunflower sunflower-hat-box citrus-blossom serene-blue lavender-dream blush-garden rose-luxe-box",
  "for-him": "calla-boutonniere sunflower-hat-box autumn-sunflower serene-blue timeless-ivory",
  "just-because": "sunrise-tulips blush-garden citrus-blossom lavender-dream autumn-sunflower serene-blue peony-garden-vase sunflower-hat-box rose-luxe-box timeless-ivory",
};

async function main() {
  const [collectionRows, productRows] = await Promise.all([
    db.select({ id: collections.id, slug: collections.slug }).from(collections),
    db.select({ id: products.id, slug: products.slug }).from(products),
  ]);
  const collectionId = new Map(collectionRows.map((c) => [c.slug, c.id]));
  const productId = new Map(productRows.map((p) => [p.slug, p.id]));

  let added = 0;
  for (const [collection, members] of Object.entries(MEMBERS)) {
    for (const slug of members.split(" ")) {
      const c = collectionId.get(collection);
      const p = productId.get(slug);
      if (!c || !p) continue;
      const rows = await db.insert(productCollections).values({ productId: p, collectionId: c }).onConflictDoNothing().returning();
      added += rows.length;
    }
  }
  console.log(`Links added: ${added}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
