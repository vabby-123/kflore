import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** Button wording per collection (matched by slug); any other collection says "Explore collection". */
const BUTTON_LABELS: Record<string, string> = {
  "hand-bouquets": "Shop hand bouquets",
  "flower-boxes": "Open the box",
  "graduation-bouquets": "Celebrate the graduate",
  "birthday-flowers": "Send birthday wishes",
  "anniversary-flowers": "Show your affection",
  "sympathy-flowers": "Send your sympathy",
  "wedding-flowers": "Plan your wedding blooms",
  "grand-opening-stands": "Send congratulations",
  romantic: "Say it with romance",
  "demure-elegant": "Discover elegance",
  "bold-vibrant": "Make a statement",
  "light-playful": "Brighten their day",
  "sultry-moody": "Set the mood",
  roses: "Shop roses",
  peonies: "Shop peonies",
  lilies: "Shop lilies",
  tulips: "Shop tulips",
  orchids: "Shop orchids",
  hydrangeas: "Shop hydrangeas",
  ranunculus: "Shop ranunculus",
  vases: "Shop vase blooms",
  baskets: "Shop baskets",
  "gift-sets": "Find a gift",
  congratulations: "Cheer them on",
  "for-him": "Surprise him",
  "just-because": "Send a little joy",
};

/**
 * Image-led collection tile. Hover: the image zooms and the overlay darkens; hovering the button slides
 * its burgundy fill away. The button is always visible; the tagline is left off phones so the photo shows.
 * The tile's box is sized by its parent (aspect-ratio or grid height), so nothing shifts on load.
 */
export function CollectionCard({
  name,
  slug,
  tagline,
  image,
  className,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  headingLevel = 3,
  priority = false,
}: {
  name: string;
  slug: string;
  tagline?: string | null;
  image?: string | null;
  className?: string;
  sizes?: string;
  headingLevel?: 2 | 3;
  priority?: boolean;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Link
      href={`/collections/${slug}`}
      className={cn("focus-ring group relative isolate flex flex-col justify-end overflow-hidden bg-burgundy", className)}
    >
      {image ? (
        <Image
          src={image}
          alt=""
          fill
          sizes={sizes}
          preload={priority}
          className="-z-10 object-cover transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
        />
      ) : (
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-burgundy via-burgundy-light to-taupe" aria-hidden="true" />
      )}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-soft-black/85 via-soft-black/35 to-soft-black/5 transition-opacity duration-[600ms] group-hover:from-soft-black/90"
        aria-hidden="true"
      />
      <div className="flex flex-col gap-2 p-3 sm:p-7 lg:p-9">
        <Heading className="font-serif-display text-2xl leading-tight text-ivory sm:text-3xl lg:text-[2.1rem]">{name}</Heading>
        {tagline && <p className="hidden max-w-xs sm:block text-sm leading-relaxed text-ivory/85">{tagline}</p>}
        <span className="wipe-btn mt-2 w-fit max-w-full px-3 py-2.5 text-center text-[10px] font-medium uppercase tracking-[0.16em] sm:px-6 sm:py-3 sm:text-[11px]">
          {BUTTON_LABELS[slug] ?? "Explore collection"}
        </span>
      </div>
    </Link>
  );
}
