"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { OPEN_WELCOME_EVENT } from "@/lib/rewards";
import { cn } from "@/lib/utils";

const ROTATE_MS = 4500;
const arrowClass = "focus-ring absolute top-1/2 -translate-y-1/2 p-2 opacity-70 transition-opacity hover:opacity-100";

/**
 * Top bar that shows one message at a time: the same-day cut-off, the sign-up offer and the message
 * saved in Admin → Storefront. Pauses while the pointer or keyboard focus is on it.
 */
export function AnnouncementCarousel({ message, href }: { message: string; href?: string | null }) {
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  const slides: React.ReactNode[] = [
    <>Kindly order by 1:00PM for same-day delivery 🚚</>,
    <>
      🎁 10% off your first order! T&amp;C apply.{" "}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_WELCOME_EVENT))}
        className="focus-ring uppercase underline underline-offset-4"
      >
        Sign up today
      </button>{" "}
      💐
    </>,
    href ? (
      <Link href={href} className="focus-ring hover:opacity-80">
        {message}
      </Link>
    ) : (
      message
    ),
  ];
  const count = slides.length;
  const move = (step: number) => setIndex((i) => (i + step + count) % count);

  // Restarts whenever the message changes, so an arrow click gets the full reading time.
  React.useEffect(() => {
    if (paused) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [index, paused, count]);

  return (
    <div
      className="relative mx-auto flex h-9 max-w-2xl items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <button type="button" aria-label="Previous message" onClick={() => move(-1)} className={cn(arrowClass, "left-1")}>
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>
      {/* All messages share one grid cell, so switching is a cross-fade with no layout shift. */}
      <div className="grid w-full px-9">
        {slides.map((slide, i) => (
          <p
            key={i}
            aria-hidden={i !== index}
            className={cn(
              "col-start-1 row-start-1 self-center leading-tight transition-[opacity,visibility] duration-500",
              i === index ? "visible opacity-100" : "invisible opacity-0"
            )}
          >
            {slide}
          </p>
        ))}
      </div>
      <button type="button" aria-label="Next message" onClick={() => move(1)} className={cn(arrowClass, "right-1")}>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
