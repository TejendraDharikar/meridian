"use client";

import { BarPlot, ChartTable } from "./bar-plot";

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

/**
 * One series of vertical bars from zero. Pointing at a bar shows its value; the table has every
 * value for keyboard and screen reader users.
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
  const tooltip = (bar: Bar | undefined) => (
    <>
      <span className="font-bold">
        {bar?.value == null ? "Nothing logged" : formatValue(bar.value)}
      </span>
      <span className="text-ink/75">{bar?.name}</span>
    </>
  );
  return (
    <figure className="flex flex-col gap-2">
      <BarPlot
        description={describe(title, bars, formatValue)}
        groups={bars.map(({ key, label, value }) => ({
          key,
          label,
          bars: [{ key, value, toneClass: TONE_CLASSES[tone] }],
        }))}
        formatTick={formatTick}
        tickUnit={tickUnit}
        goalValue={goal?.value}
        renderTooltip={(index) => tooltip(bars[index])}
      />
      {goal ? (
        <figcaption className="flex items-center gap-2 text-sm text-ink/75">
          <span aria-hidden="true" className="w-5 border-t-2 border-dashed border-ink/50" />
          {goal.label}
        </figcaption>
      ) : null}
      <ChartTable title={title}>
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
      </ChartTable>
    </figure>
  );
}
