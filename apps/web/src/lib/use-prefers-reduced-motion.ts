"use client";

import { useSyncExternalStore } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

function getSnapshot(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** True when the user asked for less motion, for animations that CSS `motion-safe:` cannot reach. */
export function usePrefersReducedMotion(): boolean {
  // The server cannot know, so it renders the reduced version.
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
