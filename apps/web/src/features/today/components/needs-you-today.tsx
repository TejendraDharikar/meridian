"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Area } from "@/components/screens";
import { useMetrics, useRecentEntries } from "@/features/metrics/api/use-metrics";
import { QuickLogForm } from "@/features/metrics/components/quick-log-form";
import { useBudgets } from "@/features/money/api/use-money";
import { useRecurringTransactions } from "@/features/money/api/use-recurring";
import { BUDGETS_SECTION_ID } from "@/features/money/routes";
import { usePlans } from "@/features/plans/api/use-plans";
import { describeTiming } from "@/features/plans/plan-timing";
import { type CalendarDate, formatShortDate, monthOf } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import {
  budgetsOver,
  metricsNotLoggedToday,
  plansNeedingAttention,
  repeatsDue,
} from "../attention";

const LINK_CLASSES =
  "font-semibold text-area underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** The line on top tucks under the card's edge in the first row, in one column or two. */
const ROW_CLASSES = "-mt-px @xl:last:odd:col-span-2 border-t border-ink/10 px-4 py-3";

function Line({ area, children }: Readonly<{ area: Area; children: ReactNode }>) {
  return (
    <li data-area={area} className={`${ROW_CLASSES} text-sm`}>
      {children}
    </li>
  );
}

/** Everything the card reads, and whether it has all loaded. A failed source just shows nothing. */
function useAttentionSources(today: CalendarDate) {
  const metrics = useMetrics();
  const metricList = metrics.data?.pages.flatMap((page) => page.items) ?? [];
  const entries = useRecentEntries(
    metricList.map((metric) => metric.id),
    today,
  );
  const plans = usePlans();
  const rules = useRecurringTransactions();
  const budgets = useBudgets(monthOf(today));
  const isLoading =
    metrics.isPending ||
    entries.some((query) => query.isPending) ||
    plans.isPending ||
    rules.isPending ||
    budgets.isPending;
  const entriesByMetricId = new Map(
    metricList.flatMap((metric, index) => {
      const page = entries[index]?.data;
      return page ? [[metric.id, page.items] as const] : [];
    }),
  );
  return {
    isLoading,
    metrics: metricsNotLoggedToday(entriesByMetricId, today).flatMap((id) =>
      metricList.filter((metric) => metric.id === id),
    ),
    plans: plansNeedingAttention(plans.data?.pages.flatMap((page) => page.items) ?? [], today),
    repeats: repeatsDue(rules.data?.items ?? [], today),
    budgets: budgetsOver(budgets.data?.items ?? []),
  };
}

/**
 * On today only: the things elsewhere in Meridian that want attention today, so Today is the one
 * screen to open. Metrics not logged yet can be logged right here; the rest link to their screen.
 * Hidden while loading and when nothing needs attention.
 */
export function NeedsYouToday({ today }: Readonly<{ today: CalendarDate }>) {
  const sources = useAttentionSources(today);
  const count =
    sources.metrics.length + sources.plans.length + sources.repeats.length + sources.budgets.length;
  if (sources.isLoading || count === 0) return null;

  return (
    <section aria-labelledby="needs-you-heading" className="@container flex flex-col gap-4">
      <h2
        id="needs-you-heading"
        className="font-display text-xl font-bold xl:flex xl:min-h-11 xl:items-center"
      >
        Needs you today
      </h2>
      <ul className="grid overflow-hidden @xl:grid-cols-2 rounded-2xl bg-surface shadow-sm">
        {sources.metrics.map((metric) => (
          <li key={`metric-${metric.id}`} className={ROW_CLASSES}>
            <QuickLogForm metric={metric} today={today} />
          </li>
        ))}
        {sources.plans.map((plan) => (
          <Line area="plans" key={`plan-${plan.id}`}>
            <Link href="/plans" className={LINK_CLASSES}>
              {plan.title}
            </Link>
            <span className={plan.status === "OVERDUE" ? "text-danger" : "text-ink/75"}>
              {" · "}
              {describeTiming(plan, today)}
            </span>
          </Line>
        ))}
        {sources.repeats.map((rule) => (
          <Line area="money" key={`repeat-${rule.id}`}>
            <Link href="/money" className={LINK_CLASSES}>
              {rule.note ?? (rule.type === "EXPENSE" ? "Repeating expense" : "Repeating income")}
            </Link>
            <span className="text-ink/75">
              {" · "}
              {formatMoney(rule.amountMinor, rule.currency)} due{" "}
              {rule.nextDate === today
                ? "today"
                : `since ${formatShortDate(rule.nextDate ?? today)}`}
            </span>
          </Line>
        ))}
        {sources.budgets.map((budget) => (
          <Line area="money" key={`budget-${budget.id}`}>
            <Link href={`/money#${BUDGETS_SECTION_ID}`} className={LINK_CLASSES}>
              {budget.categoryName}
            </Link>
            <span className="text-danger">
              {" · "}
              {formatMoney(Math.abs(budget.remainingMinor), budget.currency)} over budget
            </span>
          </Line>
        ))}
      </ul>
    </section>
  );
}
