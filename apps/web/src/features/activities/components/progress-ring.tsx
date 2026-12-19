"use client";

import { useHasDrawn } from "@/lib/use-has-drawn";

const SIZE = 132;
const STROKE_WIDTH = 12;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface ProgressRingProps {
  done: number;
  total: number;
  /** The accessible name; it says what the numbers count. */
  label: string;
}

/**
 * Done / total as a ring. It draws in from empty on first paint and animates later changes;
 * `motion-reduce` turns the animation off.
 */
export function ProgressRing({ done, total, label }: ProgressRingProps) {
  const hasDrawn = useHasDrawn();

  const fraction = total === 0 ? 0 : done / total;
  const offset = hasDrawn ? CIRCUMFERENCE * (1 - fraction) : CIRCUMFERENCE;

  return (
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
        className="-rotate-90"
        role="img"
        aria-label={label}
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE_WIDTH}
          className="stroke-white/15"
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE_WIDTH}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          className="stroke-highlight transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center"
      >
        <span className="font-display text-3xl font-bold">
          {done}/{total}
        </span>
        <span className="text-xs tracking-wide text-white/85 uppercase">done</span>
      </div>
    </div>
  );
}
