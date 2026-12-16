/**
 * Puts the shop's own photos everywhere the stock photos were used: product galleries, the three homepage
 * hero slides, the category images and the "Our story" picture, and updates the "family legacy" wording.
 * Safe to run more than once.
 *
 *   npx tsx scripts/apply-site-photos.ts
 *
 * Images live in public/images/site (products/, hero-*.jpg, about-story.jpg) and public/images/collections.
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { aboutPage, categories, heroSlides, homepage, productImages, products } from "../lib/db/schema";

/** product slug -> number of photos (public/images/site/products/<slug>-<n>.jpg) */
const PRODUCT_PHOTOS: Record<string, number> = {
  "anniversary-collection": 2,
  "autumn-sunflower": 2,
  "sunflower-hat-box": 2,
  "blush-garden": 2,
  "bridal-wrist-corsage": 1,
  "burgundy-romance": 2,
  "calla-boutonniere": 1,
  "citrus-blossom": 2,
  "graduation-bloom": 2,
  "grand-opening-stand": 1,
  "lavender-dream": 2,
  "peony-garden-vase": 2,
  "rose-luxe-box": 2,
  "serene-blue": 2,
  "sunrise-tulips": 2,
  "sympathy-white-lily": 2,
  "timeless-ivory": 2,
  "wedding-cascade": 2,
};

/** hero slide title -> photo, and how dark the overlay is so the logo, menu and text stay readable */
const HERO: Record<string, { file: string; overlay: number }> = {
  "Flowers, thoughtfully arranged.": { file: "hero-1", overlay: 55 },
  "For moments worth remembering.": { file: "hero-2", overlay: 60 },
  "Make their day bloom.": { file: "hero-3", overlay: 50 },
};

/** Extra colourful slides, added after the first three (matched by title, so re-running never duplicates). */
const EXTRA_HERO = [
  {
    eyebrow: "KFLORÉ / IN FULL COLOUR",
    title: "Colour that makes a statement.",
    subtitle: "Bold, vibrant bouquets for the moments that deserve more.",
    file: "hero-4",
    primaryCtaLabel: "BOLD & VIBRANT",
    primaryCtaHref: "/collections/bold-vibrant",
    textPosition: "right",
    overlayOpacity: 50,
    sortOrder: 3,
  },
  {
    eyebrow: "KFLORÉ / GRADUATIONS",
    title: "Celebrate the graduate.",
    subtitle: "Bright, joyful bouquets to mark the milestone.",
    file: "hero-5",
    primaryCtaLabel: "GRADUATION BOUQUETS",
    primaryCtaHref: "/collections/graduation-bouquets",
    textPosition: "center",
    overlayOpacity: 50,
    sortOrder: 4,
  },
];

/** "Our story": the outside picture is the homepage teaser, the inside picture is the About page. */
const ABOUT_IMAGE = "/images/site/about-story.jpg";
const ABOUT_PAGE_IMAGE = "/images/photos/our-story-bouquet.jpg";

async function main() {
  // Products
  let photos = 0;
  for (const [slug, count] of Object.entries(PRODUCT_PHOTOS)) {
    const [p] = await db.select({ id: products.id, name: products.name }).from(products).where(eq(products.slug, slug));
    if (!p) {
      console.log(`  (no product "${slug}", skipped)`);
      continue;
    }
    await db.delete(productImages).where(eq(productImages.productId, p.id));
    for (let i = 1; i <= count; i++) {
      await db.insert(productImages).values({ productId: p.id, url: `/images/site/products/${slug}-${i}.jpg`, altText: p.name, sortOrder: i - 1 });
      photos++;
    }
  }

  // Categories reuse the matching collection cover.
  const cats = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
  for (const c of cats) {
    await db.update(categories).set({ image: `/images/collections/${c.slug}.jpg` }).where(eq(categories.id, c.id));
  }

  // Hero slides
  let heroes = 0;
  for (const [title, { file, overlay }] of Object.entries(HERO)) {
    const rows = await db
      .update(heroSlides)
      .set({ image: `/images/site/${file}.jpg`, mobileImage: `/images/site/${file}-m.jpg`, overlayOpacity: overlay, updatedAt: new Date() })
      .where(eq(heroSlides.title, title))
      .returning({ id: heroSlides.id });
    heroes += rows.length;
  }

  for (const s of EXTRA_HERO) {
    const { file, ...slide } = s;
    const fields = { ...slide, image: `/images/site/${file}.jpg`, mobileImage: `/images/site/${file}-m.jpg`, active: true };
    const [existing] = await db.select({ id: heroSlides.id }).from(heroSlides).where(eq(heroSlides.title, s.title));
    if (existing) await db.update(heroSlides).set({ ...fields, updatedAt: new Date() }).where(eq(heroSlides.id, existing.id));
    else {
      await db.insert(heroSlides).values(fields);
      heroes++;
    }
  }

  // Our story pictures and wording
  await db.update(aboutPage).set({ image: ABOUT_PAGE_IMAGE, updatedAt: new Date() }).where(eq(aboutPage.id, "about"));
  const [home] = await db.select().from(homepage).where(eq(homepage.id, "homepage"));
  if (home) {
    await db
      .update(homepage)
      .set({ aboutImage: ABOUT_IMAGE, aboutExcerpt: home.aboutExcerpt?.replace(/family[- ](run )?florist/i, "family legacy") ?? home.aboutExcerpt, updatedAt: new Date() })
      .where(eq(homepage.id, "homepage"));
  }

  console.log(`Product photos: ${photos}. Categories: ${cats.length}. Hero slides: ${heroes}. About + homepage updated.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
