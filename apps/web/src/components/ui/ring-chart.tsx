"use client";

import { type ReactNode, useState } from "react";
import { buildRing, formatShare, type RingSegment, type RingSlice } from "@/lib/ring-chart";
import { useHasDrawn } from "@/lib/use-has-drawn";

const SIZE = 120;
const STROKE_WIDTH = 16;
/** Room for the slice being pointed at, which grows outwards and inwards. */
const ACTIVE_EXTRA_WIDTH = 4;
const RADIUS = (SIZE - STROKE_WIDTH - ACTIVE_EXTRA_WIDTH) / 2;
/** The slices' lengths are given as parts of this, whatever the radius. */
const PATH_LENGTH = 1;
/** Space between slices, so neighbours stay apart without relying on their colours. */
const GAP = 2 / (2 * Math.PI * RADIUS);
/** What is left of a slice that is thinner than the gap. */
const MIN_LENGTH = GAP / 2;

interface RingProps {
  /** What the ring divides up, e.g. "Sets per muscle group". */
  title: string;
  segments: readonly RingSegment[];
  /** The slice being pointed at, here or in a legend. */
  activeKey?: string | null;
  onActivate?: (key: string | null) => void;
  className?: string;
  /** Shown in the middle. It repeats what the legend says, so screen readers skip it. */
  children: ReactNode;
}

function describe(title: string, segments: readonly RingSegment[]): string {
  const parts = segments.map(({ label, share }) => `${label} ${formatShare(share)}`);
  return `${title}: ${parts.length === 0 ? "nothing yet" : parts.join(", ")}`;
}

function sliceLength({ share }: RingSegment, isOnly: boolean): number {
  return isOnly ? PATH_LENGTH : Math.max(share - GAP, MIN_LENGTH);
}

/** Parts of a whole as a ring that draws in from empty. Use it with a legend: it has no labels. */
export function Ring({
  title,
  segments,
  activeKey = null,
  onActivate,
  className = "size-40",
  children,
}: RingProps) {
  const hasDrawn = useHasDrawn();
  return (
    <div className={`relative shrink-0 ${className}`}>
      <svg
        viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
        className="size-full -rotate-90"
        role="img"
        aria-label={describe(title, segments)}
        onPointerLeave={() => onActivate?.(null)}
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE_WIDTH}
          className={segments.length === 0 ? "stroke-current opacity-15" : "stroke-transparent"}
        />
        {segments.map((segment) => {
          const length = hasDrawn ? sliceLength(segment, segments.length === 1) : 0;
          const isFaded = activeKey !== null && activeKey !== segment.key;
          return (
            <circle
              key={segment.key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              pathLength={PATH_LENGTH}
              strokeWidth={STROKE_WIDTH + (activeKey === segment.key ? ACTIVE_EXTRA_WIDTH : 0)}
              strokeDasharray={`${String(length)} ${String(PATH_LENGTH - length)}`}
              strokeDashoffset={-segment.start}
              style={{ stroke: segment.color }}
              // Only the painted part answers the pointer; the circles lie on top of each other.
              className={`pointer-events-[visibleStroke] transition-[stroke-dasharray,stroke-width,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${isFaded ? "opacity-40" : ""} ${length === 0 ? "invisible" : ""}`}
              onPointerEnter={() => onActivate?.(segment.key)}
            />
          );
        })}
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-7 text-center"
      >
        {children}
      </div>
    </div>
  );
}

interface LegendRowProps {
  segment: RingSegment;
  formatValue: (value: number) => string;
  isActive: boolean;
  onActivate: (key: string | null) => void;
}

function LegendRow({ segment, formatValue, isActive, onActivate }: LegendRowProps) {
  return (
    <li
      className={`flex items-baseline gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors ${isActive ? "bg-ink/5" : ""}`}
      onPointerEnter={() => {
        onActivate(segment.key);
      }}
      onPointerLeave={() => {
        onActivate(null);
      }}
    >
      <span
        aria-hidden="true"
        className="size-3 shrink-0 self-start rounded-sm mt-1"
        style={{ backgroundColor: segment.color }}
      />
      <span className="min-w-0 flex-1">
        <span className="font-semibold break-words">{segment.label}</span>
        {segment.detail ? (
          <span className="block text-xs break-words text-ink/75">{segment.detail}</span>
        ) : null}
      </span>
      <span className="text-ink/75 tabular-nums">{formatValue(segment.value)}</span>
      <span className="w-10 text-right font-semibold tabular-nums">
        {formatShare(segment.share)}
      </span>
    </li>
  );
}

interface RingChartProps {
  title: string;
  /** Drawn in this order. Amounts of zero or less are left out. */
  slices: readonly RingSlice[];
  formatValue: (value: number) => string;
  /** Shorter form for the middle of the ring; defaults to `formatValue`. */
  formatTotal?: (value: number) => string;
  /** Under the total in the middle, e.g. "spent". */
  totalLabel: string;
}

/**
 * Parts of a whole: a ring with the total in its middle and a legend with every amount and share.
 * Pointing at a slice or its legend row picks it out and puts its amount in the middle.
 */
export function RingChart({
  title,
  slices,
  formatValue,
  formatTotal = formatValue,
  totalLabel,
}: RingChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const { total, segments } = buildRing(slices);
  const active = segments.find((segment) => segment.key === activeKey);
  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-4 @md:flex-row @md:gap-6">
        <Ring title={title} segments={segments} activeKey={activeKey} onActivate={setActiveKey}>
          <span className="font-display text-lg leading-tight font-bold">
            {formatTotal(active?.value ?? total)}
          </span>
          <span className="line-clamp-2 text-xs text-ink/75">{active?.label ?? totalLabel}</span>
        </Ring>
        <ul className="flex w-full min-w-0 flex-1 flex-col">
          {segments.map((segment) => (
            <LegendRow
              key={segment.key}
              segment={segment}
              formatValue={formatValue}
              isActive={segment.key === activeKey}
              onActivate={setActiveKey}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
