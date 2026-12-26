"use client";

import { type ReactNode, useRef, useState } from "react";
import { buildBarAxis, labelInterval } from "@/lib/bar-chart";
import { useElementWidth } from "@/lib/use-element-width";
import { useHasDrawn } from "@/lib/use-has-drawn";

const BAR_STAGGER_MS = 18;
/** Used before the plot is measured; the real width replaces it on the first frame. */
const FALLBACK_WIDTH = 600;
const THIRDS = 3;
const TOOLTIP_SHIFT = ["translate-x-0", "-translate-x-1/2", "-translate-x-full"] as const;

/** Bars that stand together on the axis: one, or one per series. */
export interface BarGroup {
  key: string;
  /** Short text underneath, e.g. "Mon". Left out where labels would touch. */
  label: string;
  /** Null when there is no value; it takes up no height, like zero. */
  bars: readonly { key: string; value: number | null; toneClass: string }[];
}

interface BarPlotProps {
  /** Says in words what the plot shows. */
  description: string;
  groups: readonly BarGroup[];
  formatTick: (value: number) => string;
  /** Gridlines fall on round numbers of this many values. */
  tickUnit?: number;
  /** Where to draw a dashed line across the bars. */
  goalValue?: number | undefined;
  renderTooltip: (index: number) => ReactNode;
}

/** 0, 1 or 2: opens the tooltip rightwards, centred or leftwards so it stays inside the card. */
function tooltipSide(index: number, count: number): 0 | 1 | 2 {
  const position = (index + 0.5) / count;
  if (position < 1 / THIRDS) return 0;
  return position > (THIRDS - 1) / THIRDS ? 2 : 1;
}

/**
 * The axis, gridlines and vertical bars that every bar chart shares. Bars grow in one after
 * another, and slide to their new height when the values change. Pointing at a group shows its
 * tooltip.
 */
export function BarPlot({
  description,
  groups,
  formatTick,
  tickUnit = 1,
  goalValue,
  renderTooltip,
}: BarPlotProps) {
  const hasDrawn = useHasDrawn();
  const plotRef = useRef<HTMLDivElement>(null);
  const plotWidth = useElementWidth(plotRef, FALLBACK_WIDTH);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const values = groups.flatMap((group) => group.bars.map((bar) => bar.value ?? 0));
  const axis = buildBarAxis([...values, goalValue ?? 0], tickUnit);
  const labelEvery = labelInterval(groups.length, plotWidth);
  const side = tooltipSide(activeIndex ?? 0, groups.length);
  const activeLeft = (((activeIndex ?? 0) + side / 2) / groups.length) * 100;

  return (
    <div className="flex gap-2 pt-2">
      <div aria-hidden="true" className="relative h-40 w-14 shrink-0 text-xs text-ink/75">
        {axis.ticks.map((tick) => (
          <span
            key={tick.value}
            className="absolute right-0 translate-y-1/2 whitespace-nowrap tabular-nums"
            style={{ bottom: `${String(tick.percent)}%` }}
          >
            {formatTick(tick.value)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          ref={plotRef}
          role="img"
          aria-label={description}
          className="relative h-40"
          onPointerLeave={() => {
            setActiveIndex(null);
          }}
        >
          {axis.ticks.map((tick) => (
            <span
              key={tick.value}
              className={`absolute inset-x-0 h-px ${tick.value === 0 ? "bg-ink/40" : "bg-ink/10"}`}
              style={{ bottom: `${String(tick.percent)}%` }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {groups.map((group, index) => (
              <div
                key={group.key}
                className={`flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-lg px-px ${index === activeIndex ? "bg-ink/5" : ""}`}
                onPointerEnter={() => {
                  setActiveIndex(index);
                }}
              >
                {group.bars.map((bar) => (
                  <span
                    key={bar.key}
                    className={`block w-3/5 max-w-6 min-w-1 rounded-t-sm transition-[height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${bar.toneClass}`}
                    style={{
                      height: hasDrawn ? `${String(axis.toPercent(bar.value ?? 0))}%` : "0%",
                      transitionDelay: `${String(index * BAR_STAGGER_MS)}ms`,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          {goalValue === undefined ? null : (
            <span
              className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/50"
              style={{ bottom: `${String(axis.toPercent(goalValue))}%` }}
            />
          )}
          {activeIndex === null || activeIndex >= groups.length ? null : (
            <div
              className={`pointer-events-none absolute -top-2 z-10 flex -translate-y-full flex-col rounded-xl bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg ring-1 ring-ink/10 ${TOOLTIP_SHIFT[side]}`}
              style={{ left: `${String(activeLeft)}%` }}
            >
              {renderTooltip(activeIndex)}
            </div>
          )}
        </div>
        <div aria-hidden="true" className="flex pt-1 text-xs text-ink/75">
          {groups.map((group, index) => (
            <span key={group.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
              {index % labelEvery === 0 ? group.label : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Every value as a table behind a toggle, so nothing lives only in the chart. */
export function ChartTable({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <details>
      <summary className="min-h-11 w-fit cursor-pointer content-center text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Show as a table<span className="sr-only">: {title}</span>
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-2xl bg-background">
        <table className="w-full text-sm">
          <caption className="sr-only">{title}</caption>
          {children}
        </table>
      </div>
    </details>
  );
}
