"use client";

import { useEffect, useRef, useState } from "react";

const COUNT_UP_DURATION_MS = 700;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function shouldAnimate(): boolean {
  return (
    typeof window.matchMedia === "function" && !window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/**
 * Counts an integer (such as an amount in minor units) up from its previous value to `target`.
 * Intermediate values are rounded to whole minor units; with reduced motion it jumps straight there.
 */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  const valueRef = useRef(0);

  useEffect(() => {
    const show = (next: number) => {
      valueRef.current = next;
      setValue(next);
    };
    if (!shouldAnimate()) {
      show(target);
      return;
    }
    const start = valueRef.current;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min((now - startedAt) / COUNT_UP_DURATION_MS, 1);
      show(Math.round(start + (target - start) * easeOutCubic(progress)));
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target]);

  return value;
}
