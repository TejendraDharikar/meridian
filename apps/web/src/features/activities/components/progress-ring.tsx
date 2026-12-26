"use client";

import { useId } from "react";
import { useHasDrawn } from "@/lib/use-has-drawn";

const SIZE = 132;
const STROKE_WIDTH = 12;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const SHINE_WIDTH = 2;
const SHINE_OFFSET = 2.5;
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
  const gradientId = useId();
  const isComplete = total > 0 && done === total;

  const fraction = total === 0 ? 0 : done / total;
  const offset = hasDrawn ? CIRCUMFERENCE * (1 - fraction) : CIRCUMFERENCE;

  return (
    <div
      // key replays the turn when the last thing is ticked off.
      key={isComplete ? "complete" : "partial"}
      className="relative size-33 depth-3d shrink-0 motion-safe:animate-turn-in motion-safe:group-hover/hero:translate-z-12 lg:size-40"
    >
      <svg
        viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
        className="size-full -rotate-90 drop-shadow-[0_10px_14px_rgb(0_0_0/0.45)]"
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id={gradientId}>
            <stop offset="0%" className="[stop-color:var(--color-highlight)]" />
            <stop offset="100%" className="[stop-color:var(--color-accent-soft)]" />
          </linearGradient>
        </defs>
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
          stroke={`url(#${gradientId})`}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
        {/* Light along the ring's outer edge, which makes the flat band look round. */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS + SHINE_OFFSET}
          fill="none"
          strokeWidth={SHINE_WIDTH}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={hasDrawn ? 1 - fraction : 1}
          className={`stroke-white/50 transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none ${fraction === 0 ? "opacity-0" : ""}`}
        />
      </svg>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center"
      >
        <span className="font-display text-3xl font-bold lg:text-4xl">
          {done}/{total}
        </span>
        <span className="text-xs tracking-wide text-white/85 uppercase">done</span>
      </div>
    </div>
  );
}
