"use client";

import { type RefObject, useEffect, useState } from "react";

/**
 * The element's current width in CSS pixels, kept up to date as it resizes. Charts draw at real
 * pixel sizes this way, so lines and dots stay the same thickness on a phone and a desktop.
 * Returns `fallback` until measured, or where ResizeObserver is missing (tests).
 */
export function useElementWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return width;
}
