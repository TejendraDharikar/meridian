"use client";

import { useEffect, useState } from "react";

/**
 * False on the first paint and true one frame later, so bars, rings and lines can transition from
 * empty to their value. CSS `motion-reduce:` decides whether that change animates.
 */
export function useHasDrawn(): boolean {
  const [hasDrawn, setHasDrawn] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setHasDrawn(true);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return hasDrawn;
}
