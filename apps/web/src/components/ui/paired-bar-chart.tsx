import { BarPlot, ChartTable } from "./bar-plot";

const CELL_CLASSES = "px-3 py-2 text-right tabular-nums whitespace-nowrap";

export interface BarPair {
  key: string;
  /** Short text under the pair, e.g. "2 Nov". */
  label: string;
  /** The full name for the tooltip and table, e.g. "2 Nov – 8 Nov". */
  name: string;
  /** One value per series. Null when there is nothing to show yet, unlike zero. */
  values: readonly [number | null, number | null];
}

export interface PairSeries {
  /** E.g. "Income". */
  label: string;
  toneClass: string;
}

interface PairedBarChartProps {
  title: string;
  series: readonly [PairSeries, PairSeries];
  pairs: readonly BarPair[];
  formatValue: (value: number) => string;
  /** Shorter form for the axis. */
  formatTick: (value: number) => string;
}

function describe({ title, series, pairs, formatValue }: PairedBarChartProps): string {
  const highest = series.map(({ label }, index) => {
    const best = pairs.reduce<{ value: number; name: string } | null>((found, pair) => {
      const value = pair.values[index] ?? 0;
      return value > (found?.value ?? 0) ? { value, name: pair.name } : found;
    }, null);
    return best
      ? `highest ${label.toLowerCase()} ${formatValue(best.value)}, ${best.name}`
      : `no ${label.toLowerCase()}`;
  });
  return `${title}: ${highest.join("; ")}`;
}

/** Two series side by side on one axis, to compare them with each other over time. */
export function PairedBarChart(props: PairedBarChartProps) {
  const { title, series, pairs, formatValue, formatTick } = props;
  const show = (value: number | null | undefined) => (value == null ? "—" : formatValue(value));
  return (
    <figure className="flex flex-col gap-2">
      <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/80">
        {series.map(({ label, toneClass }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-sm ${toneClass}`} />
            {label}
          </li>
        ))}
      </ul>
      <BarPlot
        description={describe(props)}
        groups={pairs.map(({ key, label, values }) => ({
          key,
          label,
          bars: series.map((item, index) => ({
            key: item.label,
            value: values[index] ?? null,
            toneClass: item.toneClass,
          })),
        }))}
        formatTick={formatTick}
        renderTooltip={(index) => (
          <>
            <span className="font-bold">{pairs[index]?.name}</span>
            {series.map(({ label, toneClass }, seriesIndex) => (
              <span key={label} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-0.5 w-3 rounded-full ${toneClass}`} />
                <span className="font-semibold">{show(pairs[index]?.values[seriesIndex])}</span>
                <span className="text-ink/75">{label.toLowerCase()}</span>
              </span>
            ))}
          </>
        )}
      />
      <ChartTable title={title}>
        <thead>
          <tr className="text-ink/75">
            <th scope="col" className="px-3 py-2 text-left font-semibold">
              Dates
            </th>
            {series.map(({ label }) => (
              <th key={label} scope="col" className={`${CELL_CLASSES} font-semibold`}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {pairs.map((pair) => (
            <tr key={pair.key}>
              <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                {pair.name}
              </th>
              {series.map(({ label }, index) => (
                <td key={label} className={CELL_CLASSES}>
                  {show(pair.values[index])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </ChartTable>
    </figure>
  );
}
