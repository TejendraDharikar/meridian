"use client";

import type { ReactNode } from "react";
import { tiltTowardsPointer } from "@/lib/tilt";

const MAX_TILT_DEGREES = 3;

/** A tile inside the hero that comes towards you while the mouse is over the card. */
export const HERO_DEPTH_CLASSES = "motion-safe:group-hover/hero:translate-z-8";

interface AreaHeroProps {
  /** The section's name for screen readers. */
  label: string;
  /** Lies still under the mouse. For a hero with a chart, which is harder to read at an angle. */
  isFlat?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * The dark card at the top of a screen, in the colour of the area it belongs to. It leans towards
 * the mouse. An element between it and a tile with depth needs `transform-3d`, or the tile lies flat.
 */
export function AreaHero({ label, isFlat = false, className = "gap-5", children }: AreaHeroProps) {
  return (
    <section
      aria-label={label}
      {...(isFlat ? {} : tiltTowardsPointer(MAX_TILT_DEGREES))}
      className={`group/hero relative flex flex-col rounded-3xl bg-hero-area p-5 text-white shadow-lg sm:p-6 dark:ring-1 dark:ring-white/10 ${isFlat ? "" : "tilt-3d"} ${className}`}
    >
      {/* The glow is clipped on its own: clipping the card would flatten its depth. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
      >
        <span className="absolute -right-24 -bottom-32 size-80 rounded-full bg-radial from-highlight/12 to-transparent to-70% motion-safe:animate-bloom" />
      </span>
      {children}
    </section>
  );
}
