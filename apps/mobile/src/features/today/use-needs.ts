import { isDueOn } from "@/features/metrics/log-cadence";
import { useInvalidateMetrics, useMetrics, useRecentEntries } from "@/features/metrics/use-metrics";
import { useBudgets, useInvalidateMoney } from "@/features/money/use-budgets";
import { useInvalidateRecurring, useRecurringTransactions } from "@/features/money/use-recurring";
import { useInvalidatePlans, usePlans } from "@/features/plans/use-plans";
import { type CalendarDate, monthOf } from "@/lib/dates";
import { budgetsOver, plansNeedingAttention, repeatsDue } from "./attention";

/** What wants attention today, and whether it has all loaded. A failed source just shows nothing. */
export function useNeeds(today: CalendarDate) {
  const metrics = useMetrics();
  const metricList = metrics.data ?? [];
  const recent = useRecentEntries(
    metricList.map((metric) => metric.id),
    today,
  );
  const plans = usePlans();
  const rules = useRecurringTransactions();
  const budgets = useBudgets(monthOf(today));
  return {
    isLoading: [metrics, plans, rules, budgets, ...recent].some(({ isLoading }) => isLoading),
    metrics: metricList.filter((metric, index) => {
      const entries = recent[index]?.entries;
      return entries !== undefined && isDueOn({ metric, entries }, today);
    }),
    plans: plansNeedingAttention(plans.data ?? [], today),
    repeats: repeatsDue(rules.data ?? [], today),
    budgets: budgetsOver(budgets.data ?? []),
  };
}

export function useRefreshNeeds() {
  const invalidateMetrics = useInvalidateMetrics();
  const invalidatePlans = useInvalidatePlans();
  const invalidateRecurring = useInvalidateRecurring();
  const invalidateMoney = useInvalidateMoney();
  return () =>
    Promise.all([invalidateMetrics(), invalidatePlans(), invalidateRecurring(), invalidateMoney()]);
}
