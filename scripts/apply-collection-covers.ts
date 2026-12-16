/**
 * Puts the shop's own photos on the collections and builds the homepage "Explore collections" grid
 * from the 8 photo categories (anniversary, birthday, wedding, sympathy, graduation, bloom boxes,
 * get well soon, table arrangements). Safe to run more than once.
 *
 *   npx tsx scripts/apply-collection-covers.ts
 *
 * The images live in public/images/collections/<slug>.jpg. Draft collections are left alone.
 */
import "dotenv/config";
import { eq, inArray } from "drizzle-orm";
import { db } from "../lib/db";
import { collections, productCollections, products } from "../lib/db/schema";

const cover = (slug: string) => `/images/collections/${slug}.jpg`;

/** Collections that get the shop's own photo (published ones only; drafts keep whatever they have). */
const COVER_SLUGS = [
  "anniversary-flowers",
  "birthday-flowers",
  "wedding-flowers",
  "sympathy-flowers",
  "graduation-bouquets",
  "flower-boxes",
  "get-well-soon",
  "table-arrangements",
  "hand-bouquets",
  "grand-opening-stands",
  "romantic",
  "demure-elegant",
  "bold-vibrant",
  "sultry-moody",
  "roses",
  "peonies",
  "lilies",
  "congratulations",
];

/** The two categories that did not exist yet. */
const NEW_COLLECTIONS = [
  {
    name: "Get Well Soon",
    slug: "get-well-soon",
    tagline: "Warm wishes, beautifully delivered.",
    description: "Cheerful flowers and fruit baskets to brighten a recovery.",
    type: "OCCASION",
    sortOrder: 8,
  },
  {
    name: "Table Arrangements",
    slug: "table-arrangements",
    tagline: "Blooms to set the table.",
    description: "Vase and table arrangements for the home, the office and every celebration.",
    type: "TYPE",
    sortOrder: 9,
  },
];

/** Homepage order, top-left first. Anything not listed is taken off the homepage grid. */
const HOMEPAGE = [
  "anniversary-flowers",
  "birthday-flowers",
  "wedding-flowers",
  "sympathy-flowers",
  "graduation-bouquets",
  "flower-boxes",
  "get-well-soon",
  "table-arrangements",
];

/** Designs to list in the new collections so their pages are not empty. */
const MEMBERS: Record<string, string[]> = {
  "get-well-soon": ["citrus-blossom", "sunrise-tulips", "autumn-sunflower", "blush-garden", "sunflower-hat-box"],
  "table-arrangements": ["peony-garden-vase", "serene-blue", "timeless-ivory"],
};

async function main() {
  for (const c of NEW_COLLECTIONS) {
    await db.insert(collections).values({ ...c, status: "PUBLISHED" }).onConflictDoNothing();
  }

  let covered = 0;
  for (const slug of COVER_SLUGS) {
    const rows = await db.update(collections).set({ image: cover(slug), updatedAt: new Date() }).where(eq(collections.slug, slug)).returning({ id: collections.id });
    covered += rows.length;
    if (rows.length === 0) console.log(`  (no collection with slug "${slug}", skipped)`);
  }

  // Homepage grid: off for everything, then on for the 8 in order.
  await db.update(collections).set({ featured: false, homepagePosition: null }).where(eq(collections.featured, true));
  for (const [i, slug] of HOMEPAGE.entries()) {
    await db.update(collections).set({ featured: true, homepagePosition: i + 1, status: "PUBLISHED" }).where(eq(collections.slug, slug));
  }

  // Link designs into the new collections.
  const collectionRows = await db.select({ id: collections.id, slug: collections.slug }).from(collections).where(inArray(collections.slug, Object.keys(MEMBERS)));
  const productRows = await db.select({ id: products.id, slug: products.slug }).from(products);
  const productId = new Map(productRows.map((p) => [p.slug, p.id]));
  let linked = 0;
  for (const c of collectionRows) {
    for (const slug of MEMBERS[c.slug]) {
      const p = productId.get(slug);
      if (!p) continue;
      const rows = await db.insert(productCollections).values({ productId: p, collectionId: c.id }).onConflictDoNothing().returning();
      linked += rows.length;
    }
  }

  console.log(`Covers set: ${covered}. Homepage tiles: ${HOMEPAGE.length}. Designs linked: ${linked}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
