"use client";

import { useState } from "react";
import { buildBarAxis, labelInterval } from "@/lib/bar-chart";
import { useHasDrawn } from "@/lib/use-has-drawn";

const BAR_STAGGER_MS = 18;
const THIRDS = 3;
const TOOLTIP_SHIFT = ["translate-x-0", "-translate-x-1/2", "-translate-x-full"] as const;

export type BarTone = "primary" | "secondary";
const TONE_CLASSES: Record<BarTone, string> = {
  primary: "bg-chart-income",
  secondary: "bg-chart-spent",
};

export interface Bar {
  key: string;
  /** Short text under the bar, e.g. "Mon". Left out where labels would touch. */
  label: string;
  /** The full name for the tooltip and table, e.g. "Mon 23 Nov". */
  name: string;
  /** Null when there is no value, which is shown differently from zero in the table. */
  value: number | null;
}

interface BarChartProps {
  /** What the bars measure, e.g. "Volume lifted per week". */
  title: string;
  bars: readonly Bar[];
  formatValue: (value: number) => string;
  /** Shorter form for the axis; defaults to `formatValue`. */
  formatTick?: (value: number) => string;
  /** Gridlines fall on round numbers of this many values, e.g. 60 for minutes shown as hours. */
  tickUnit?: number;
  tone?: BarTone;
  /** A dashed line across the bars, such as a daily goal. */
  goal?: { value: number; label: string } | undefined;
}

function describe(title: string, bars: readonly Bar[], formatValue: (value: number) => string) {
  const present = bars.filter((bar) => bar.value !== null && bar.value !== 0);
  const highest = present.reduce<Bar | undefined>(
    (best, bar) => ((bar.value ?? 0) > (best?.value ?? 0) ? bar : best),
    undefined,
  );
  if (!highest) return `${title}: nothing yet`;
  return `${title}: highest ${formatValue(highest.value ?? 0)}, ${highest.name}`;
}

/** 0, 1 or 2: opens the tooltip rightwards, centred or leftwards so it stays inside the card. */
function tooltipSide(index: number, count: number): 0 | 1 | 2 {
  const position = (index + 0.5) / count;
  if (position < 1 / THIRDS) return 0;
  return position > (THIRDS - 1) / THIRDS ? 2 : 1;
}

function BarTable({
  title,
  bars,
  formatValue,
}: Readonly<Pick<BarChartProps, "title" | "bars" | "formatValue">>) {
  return (
    <details>
      <summary className="min-h-11 w-fit cursor-pointer content-center text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Show as a table<span className="sr-only">: {title}</span>
      </summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-2xl bg-background">
        <table className="w-full text-sm">
          <caption className="sr-only">{title}</caption>
          <tbody className="divide-y divide-ink/10">
            {bars.map((bar) => (
              <tr key={bar.key}>
                <th scope="row" className="px-3 py-2 text-left font-semibold">
                  {bar.name}
                </th>
                <td className="px-3 py-2 text-right tabular-nums">
                  {bar.value === null ? "—" : formatValue(bar.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * One series of vertical bars from zero. Bars grow in one after another, and slide to their new
 * height when the values change. Pointing at a bar shows its value; the table has every value for
 * keyboard and screen reader users.
 */
export function BarChart({
  title,
  bars,
  formatValue,
  formatTick = formatValue,
  tickUnit = 1,
  tone = "primary",
  goal,
}: BarChartProps) {
  const hasDrawn = useHasDrawn();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const axis = buildBarAxis([...bars.map((bar) => bar.value ?? 0), goal?.value ?? 0], tickUnit);
  const labelEvery = labelInterval(bars.length);
  const active = activeIndex === null ? undefined : bars[activeIndex];
  const side = tooltipSide(activeIndex ?? 0, bars.length);
  const activeLeft = (((activeIndex ?? 0) + side / 2) / bars.length) * 100;

  return (
    <figure className="flex flex-col gap-2">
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
            role="img"
            aria-label={describe(title, bars, formatValue)}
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
              {bars.map((bar, index) => (
                <div
                  key={bar.key}
                  className={`flex h-full min-w-0 flex-1 items-end justify-center rounded-lg px-px ${index === activeIndex ? "bg-ink/5" : ""}`}
                  onPointerEnter={() => {
                    setActiveIndex(index);
                  }}
                >
                  <span
                    className={`block w-3/5 max-w-6 min-w-1 rounded-t-sm transition-[height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${TONE_CLASSES[tone]}`}
                    style={{
                      height: hasDrawn ? `${String(axis.toPercent(bar.value ?? 0))}%` : "0%",
                      transitionDelay: `${String(index * BAR_STAGGER_MS)}ms`,
                    }}
                  />
                </div>
              ))}
            </div>
            {goal ? (
              <span
                className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/50"
                style={{ bottom: `${String(axis.toPercent(goal.value))}%` }}
              />
            ) : null}
            {active ? (
              <div
                className={`pointer-events-none absolute -top-2 z-10 flex -translate-y-full flex-col rounded-xl bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg ring-1 ring-ink/10 ${TOOLTIP_SHIFT[side]}`}
                style={{ left: `${String(activeLeft)}%` }}
              >
                <span className="font-bold">
                  {active.value === null ? "Nothing logged" : formatValue(active.value)}
                </span>
                <span className="text-ink/75">{active.name}</span>
              </div>
            ) : null}
          </div>
          <div aria-hidden="true" className="flex pt-1 text-xs text-ink/75">
            {bars.map((bar, index) => (
              <span key={bar.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
                {index % labelEvery === 0 ? bar.label : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      {goal ? (
        <figcaption className="flex items-center gap-2 text-sm text-ink/75">
          <span aria-hidden="true" className="w-5 border-t-2 border-dashed border-ink/50" />
          {goal.label}
        </figcaption>
      ) : null}
      <BarTable title={title} bars={bars} formatValue={formatValue} />
    </figure>
  );
}
