import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * KFLORÉ wordmark — the brand's gold lettering as a transparent PNG, so it sits cleanly on the
 * hero photo, the solid header and the burgundy footer alike.
 */
export function Logo({
  className,
  light,
  inherit,
}: {
  className?: string;
  /** Kept for call-site compatibility; the artwork is the same on every background. */
  light?: boolean;
  inherit?: boolean;
}) {
  return (
    <Link href="/" className={cn(
        "focus-ring inline-block",
        inherit && "logo-badge",
        !light && !inherit && "rounded-sm bg-burgundy px-4 py-2",
        className
      )} aria-label="KFLORÉ home">
      <Image
        src="/brand/kflore-wordmark.png"
        alt="KFLORÉ"
        width={900}
        height={203}
        priority
        className={cn("w-auto", light ? "h-14 md:h-20" : "h-7 lg:h-8")}
      />
    </Link>
  );
}
