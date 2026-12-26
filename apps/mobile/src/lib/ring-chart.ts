// Copied from apps/web/src/lib/ring-chart.ts. Keep the two the same; share them on a third copy.

/** Beyond this many slices a ring is hard to read, so the smallest ones share one. */
const MAX_SLICES = 6;
/** Slices under this share of the whole are too thin to see or point at. */
const MIN_VISIBLE_SHARE = 0.03;
const PERCENT = 100;
const OTHER_KEY = "other";

export interface RingSlice {
  key: string;
  label: string;
  value: number;
  /** Any CSS colour, such as `var(--color-muscle-legs)`. */
  color: string;
  /** What the slice is made of, for a slice that stands for several things. */
  detail?: string;
}

export interface RingSegment extends RingSlice {
  /** From 0 to 1: the slice's part of the whole. */
  share: number;
  /** From 0 to 1: the parts before it, which is where it begins. */
  start: number;
}

function sum(slices: readonly RingSlice[]): number {
  return slices.reduce((total, slice) => total + slice.value, 0);
}

/** Lays the slices out around a ring in the order given. Only amounts above zero have a slice. */
export function buildRing(slices: readonly RingSlice[]): {
  total: number;
  segments: RingSegment[];
} {
  const present = slices.filter((slice) => slice.value > 0);
  const total = sum(present);
  let covered = 0;
  const segments = present.map((slice) => {
    const start = covered / total;
    covered += slice.value;
    return { ...slice, share: slice.value / total, start };
  });
  return { total, segments };
}

/**
 * Largest first, with the smallest slices joined into "Other" when there are many of them or they
 * would be too thin to see. A single thin slice keeps its name, since "Other" would say less.
 */
export function groupSmallSlices(slices: readonly RingSlice[], otherColor: string): RingSlice[] {
  const sorted = slices.filter((slice) => slice.value > 0).sort((a, b) => b.value - a.value);
  const total = sum(sorted);
  const visibleCount = sorted.filter((slice) => slice.value / total >= MIN_VISIBLE_SHARE).length;
  const thinCount = sorted.length - visibleCount;
  if (thinCount < 2 && sorted.length <= MAX_SLICES) return sorted;

  const keptCount = Math.min(visibleCount, MAX_SLICES - 1);
  const grouped = sorted.slice(keptCount);
  return [
    ...sorted.slice(0, keptCount),
    {
      key: OTHER_KEY,
      label: "Other",
      value: sum(grouped),
      color: otherColor,
      detail: grouped.map((slice) => slice.label).join(", "),
    },
  ];
}

/** 0.254 → "25%". A sliver says "<1%" instead of claiming to be nothing. */
export function formatShare(share: number): string {
  const percent = Math.round(share * PERCENT);
  return percent === 0 && share > 0 ? "<1%" : `${String(percent)}%`;
}
