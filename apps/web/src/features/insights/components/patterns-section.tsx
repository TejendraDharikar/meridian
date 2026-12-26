"use client";

import { formatMetricValue, scaleMaximum } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/calendar-date";
import { CARD_LIFT_CLASSES } from "@/lib/tilt";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { findPatterns, type Pattern } from "../patterns";
import type { Insights } from "../types";

const PERCENT = 100;
const FRACTION_DIGITS = 10;

function PatternCard({ title, unit, groups }: Readonly<Pattern>) {
  const hasDrawn = useHasDrawn();
  const fullBar = scaleMaximum(unit) ?? Math.max(...groups.map((group) => group.average));
  return (
    <article
      aria-label={title}
      className={`flex min-w-0 flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm transition-[translate,box-shadow] duration-200 ${CARD_LIFT_CLASSES}`}
    >
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <dl className="flex flex-col gap-3">
        {groups.map(({ label, days, average }) => (
          <div key={label} className="flex flex-col gap-1">
            <dt className="text-sm text-ink/75">
              {label} · {days} days
            </dt>
            <dd className="flex items-center gap-3">
              <span aria-hidden="true" className="h-3 flex-1 overflow-hidden rounded-full bg-ink/5">
                <span
                  className="block h-full rounded-full bg-chart-income transition-[width] duration-700 ease-out motion-reduce:transition-none"
                  style={{
                    width: hasDrawn ? `${String((average / fullBar) * PERCENT)}%` : "0%",
                  }}
                />
              </span>
              <span className="font-semibold whitespace-nowrap tabular-nums">
                {formatMetricValue(Math.round(average * FRACTION_DIGITS) / FRACTION_DIGITS, unit)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

/** How sleep, mood and training go together. Left out until there are enough days to compare. */
export function PatternsSection({
  insights,
  today,
}: Readonly<{ insights: Insights; today: CalendarDate }>) {
  const patterns = findPatterns(insights, today);
  if (patterns.length === 0) return null;
  return (
    <section aria-labelledby="patterns-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="patterns-heading" className="font-display text-xl font-bold">
          What goes together
        </h2>
        <p className="text-sm text-ink/75">
          Daily averages side by side. One does not have to cause the other.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {patterns.map((pattern) => (
          <PatternCard key={pattern.title} {...pattern} />
        ))}
      </div>
    </section>
  );
}
