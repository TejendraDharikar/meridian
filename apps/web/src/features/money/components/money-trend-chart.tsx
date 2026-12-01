"use client";

import { useRef, useState } from "react";
import { type CalendarMonth, formatMonth, formatShortMonth } from "@/lib/calendar-date";
import { formatCompactMoney, formatMoney } from "@/lib/money";
import { useElementWidth } from "@/lib/use-element-width";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { buildMoneyTrendChart, toBarPath, toNetPath } from "../trend-chart";
import type { MonthTotals } from "../types";

const CHART_HEIGHT = 200;
/** Used before the plot is measured; the real width replaces it on the first frame. */
const FALLBACK_WIDTH = 600;
/** Below this band width, month labels would touch, so only every other one is shown. */
const MIN_LABELLED_BAND_WIDTH = 36;
const NET_DOT_RADIUS = 4;
/** Half a label's line height, to centre tick labels on their gridline. */
const TICK_LABEL_OFFSET = 8;

interface MoneyTrendChartProps {
  months: readonly MonthTotals[];
  currency: string;
  onSelectMonth: (month: CalendarMonth) => void;
}

function describeMonth(month: MonthTotals, currency: string): string {
  const format = (amount: number) => formatMoney(amount, currency);
  return (
    `${formatMonth(month.month)}: income ${format(month.incomeMinor)}, ` +
    `spent ${format(month.expenseMinor)}, net ${format(month.netMinor)}`
  );
}

function Legend() {
  return (
    <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/80">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm bg-chart-income" />
        Income
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-sm bg-chart-spent" />
        Spent
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded-full bg-ink" />
        Net
      </li>
    </ul>
  );
}

function TooltipRow({
  keyClass,
  label,
  value,
}: {
  keyClass: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className={`h-0.5 w-3 rounded-full ${keyClass}`} />
      <span className="font-semibold">{value}</span>
      <span className="text-ink/75">{label}</span>
    </div>
  );
}

interface TooltipProps {
  month: MonthTotals;
  currency: string;
  left: number;
  /** -1, 0 or 1: pins the box to the plot's left edge, centre or right edge. */
  align: -1 | 0 | 1;
}

const TOOLTIP_SHIFT = { [-1]: "translate-x-0", 0: "-translate-x-1/2", 1: "-translate-x-full" };

function Tooltip({ month, currency, left, align }: TooltipProps) {
  const format = (amount: number) => formatMoney(amount, currency);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -top-2 z-10 flex -translate-y-full flex-col gap-1 rounded-xl bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg ring-1 ring-ink/10 ${TOOLTIP_SHIFT[align]}`}
      style={{ left }}
    >
      <p className="font-bold">{formatMonth(month.month)}</p>
      <TooltipRow keyClass="bg-chart-income" label="income" value={format(month.incomeMinor)} />
      <TooltipRow keyClass="bg-chart-spent" label="spent" value={format(month.expenseMinor)} />
      <TooltipRow keyClass="bg-ink" label="net" value={format(month.netMinor)} />
    </div>
  );
}

const THIRDS = 3;

/**
 * Months in the left third open their tooltip rightwards, the right third leftwards, the rest
 * centred, so the box never runs off the card.
 */
function tooltipAlign(index: number, count: number): -1 | 0 | 1 {
  const position = (index + 0.5) / count;
  if (position < 1 / THIRDS) return -1;
  return position > (THIRDS - 1) / THIRDS ? 1 : 0;
}

/** The tooltip's anchor: the band's left edge, centre or right edge, matching its alignment. */
function tooltipLeft(column: { bandX: number; bandWidth: number }, align: -1 | 0 | 1): number {
  return column.bandX + (column.bandWidth * (align + 1)) / 2;
}

/** Labels count back from the last month, so the month being viewed is always labelled. */
function isLabelled(index: number, count: number, labelEvery: number): boolean {
  return (count - 1 - index) % labelEvery === 0;
}

/**
 * Income and spent bars per month with the net as a line, on one axis that includes zero. Each
 * month is a button: hovering or focusing it shows its figures, and pressing it opens that month.
 */
export function MoneyTrendChart({ months, currency, onSelectMonth }: MoneyTrendChartProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(plotRef, FALLBACK_WIDTH);
  const hasDrawn = useHasDrawn();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const chart = buildMoneyTrendChart(months, { width, height: CHART_HEIGHT });
  const labelEvery = (chart.columns[0]?.bandWidth ?? 0) < MIN_LABELLED_BAND_WIDTH ? 2 : 1;
  const activeMonth = activeIndex === null ? undefined : months[activeIndex];
  const activeColumn = activeIndex === null ? undefined : chart.columns[activeIndex];

  return (
    <figure className="flex flex-col gap-3">
      <Legend />
      <div className="flex gap-2 pt-2">
        <div aria-hidden="true" className="relative w-16 shrink-0" style={{ height: CHART_HEIGHT }}>
          {chart.ticks.map((tick) => (
            <span
              key={tick.value}
              className="absolute right-0 text-xs text-ink/75 tabular-nums"
              style={{ top: tick.y - TICK_LABEL_OFFSET }}
            >
              {formatCompactMoney(tick.value, currency)}
            </span>
          ))}
        </div>
        <div ref={plotRef} className="relative min-w-0 flex-1" style={{ height: CHART_HEIGHT }}>
          <svg
            aria-hidden="true"
            width={width}
            height={CHART_HEIGHT}
            className="block overflow-visible"
          >
            {chart.ticks.map((tick) => (
              <line
                key={tick.value}
                x1={0}
                x2={width}
                y1={tick.y}
                y2={tick.y}
                strokeWidth={1}
                className={tick.value === 0 ? "stroke-ink/40" : "stroke-ink/10"}
              />
            ))}
            {activeColumn ? (
              <rect
                x={activeColumn.bandX}
                y={0}
                width={activeColumn.bandWidth}
                height={CHART_HEIGHT}
                rx={8}
                className="fill-ink/5"
              />
            ) : null}
            <g
              className="transition-transform duration-700 ease-out motion-reduce:transition-none"
              style={{
                transformOrigin: `0 ${String(chart.baselineY)}px`,
                transform: `scaleY(${hasDrawn ? "1" : "0"})`,
              }}
            >
              {chart.columns.map((column) => (
                <g key={column.month}>
                  <path d={toBarPath(column.income)} className="fill-chart-income" />
                  <path d={toBarPath(column.spent)} className="fill-chart-spent" />
                </g>
              ))}
            </g>
            <path
              d={toNetPath(chart.columns)}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              className="stroke-ink"
            />
            {chart.columns.map((column) => (
              <circle
                key={column.month}
                cx={column.net.x}
                cy={column.net.y}
                r={NET_DOT_RADIUS}
                strokeWidth={2}
                className="fill-ink stroke-surface"
              />
            ))}
          </svg>
          {chart.columns.map((column, index) => {
            const month = months[index];
            if (!month) return null;
            return (
              <button
                key={column.month}
                type="button"
                aria-label={`${describeMonth(month, currency)}. Open this month`}
                className="absolute inset-y-0 rounded-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                style={{ left: column.bandX, width: column.bandWidth }}
                onPointerEnter={() => {
                  setActiveIndex(index);
                }}
                onPointerLeave={() => {
                  setActiveIndex(null);
                }}
                onFocus={() => {
                  setActiveIndex(index);
                }}
                onBlur={() => {
                  setActiveIndex(null);
                }}
                onClick={() => {
                  onSelectMonth(column.month);
                }}
              />
            );
          })}
          {activeMonth && activeColumn && activeIndex !== null ? (
            <Tooltip
              month={activeMonth}
              currency={currency}
              left={tooltipLeft(activeColumn, tooltipAlign(activeIndex, months.length))}
              align={tooltipAlign(activeIndex, months.length)}
            />
          ) : null}
        </div>
      </div>
      <div aria-hidden="true" className="ml-18 flex text-xs text-ink/75">
        {chart.columns.map((column, index) => (
          <span key={column.month} className="text-center" style={{ width: column.bandWidth }}>
            {isLabelled(index, months.length, labelEvery) ? formatShortMonth(column.month) : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
