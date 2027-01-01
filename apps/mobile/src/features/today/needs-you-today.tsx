import { type Href, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { LogDay } from "@/features/metrics/log-day";
import type { Metric } from "@/features/metrics/types";
import type { BudgetProgress, RecurringTransaction } from "@/features/money/types";
import { useIsMoneyLocked } from "@/features/money-lock/use-money-lock";
import { describeTiming } from "@/features/plans/plan-timing";
import { type CalendarDate, formatShortDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { MIN_TOUCH_SIZE, useColors } from "@/lib/theme";
import { useNeeds } from "./use-needs";

/** Keeps the card from growing far past one screen for someone who tracks many things. */
const MAX_METRIC_FIELDS = 3;

interface NeedLinkProps {
  title: string;
  detail: string;
  isUrgent?: boolean;
  href: Href;
}

/** One thing that wants attention, which opens the screen it lives on. */
function NeedLink({ title, detail, isUrgent = false, href }: Readonly<NeedLinkProps>) {
  const colors = useColors();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${detail}`}
      onPress={() => {
        // With More under a screen of More, so that going back leads there.
        router.push(href, { withAnchor: true });
      }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={[styles.title, { color: colors.accent }]}>{title}</Text>
      <Text style={{ color: isUrgent ? colors.danger : colors.inkMuted }}>{detail}</Text>
    </Pressable>
  );
}

function DueMetrics({ metrics, today }: Readonly<{ metrics: Metric[]; today: CalendarDate }>) {
  const hiddenCount = metrics.length - MAX_METRIC_FIELDS;
  return (
    <>
      {metrics.slice(0, MAX_METRIC_FIELDS).map((metric) => (
        <LogDay key={metric.id} metric={metric} day={today} today={today} />
      ))}
      {hiddenCount > 0 ? (
        <NeedLink
          title={`${String(hiddenCount)} more to log`}
          detail="Open Metrics"
          href="/metrics"
        />
      ) : null}
    </>
  );
}

function repeatTitle({ note, type }: RecurringTransaction): string {
  return note ?? (type === "EXPENSE" ? "Repeating expense" : "Repeating income");
}

function repeatTiming(rule: RecurringTransaction, today: CalendarDate): string {
  const isDueToday = rule.nextDate === null || rule.nextDate === today;
  return isDueToday ? "Due today" : `Due since ${formatShortDate(rule.nextDate ?? today)}`;
}

function amountOver({ remainingMinor, currency }: BudgetProgress): string {
  return formatMoney(Math.abs(remainingMinor), currency);
}

/** Adds the amount to a detail, unless Money is locked. */
function useWithAmount() {
  const isLocked = useIsMoneyLocked();
  return (detail: string, amount: string) => (isLocked ? detail : `${detail} · ${amount}`);
}

/**
 * The things elsewhere in the app that want attention today, so Today is the one screen to open.
 * Metrics not logged yet are logged right here; the rest open their screen. Hidden while loading
 * and when nothing needs attention.
 */
export function NeedsYouToday({ today }: Readonly<{ today: CalendarDate }>) {
  const { isLoading, metrics, plans, repeats, budgets } = useNeeds(today);
  const withAmount = useWithAmount();
  const count = metrics.length + plans.length + repeats.length + budgets.length;
  if (isLoading || count === 0) return null;

  return (
    <Card>
      <Heading size="card">Needs you today</Heading>
      <DueMetrics metrics={metrics} today={today} />
      {plans.map((plan) => (
        <NeedLink
          key={plan.id}
          title={plan.title}
          detail={describeTiming(plan, today)}
          isUrgent={plan.status === "OVERDUE"}
          href="/more/plans"
        />
      ))}
      {repeats.map((rule) => (
        <NeedLink
          key={rule.id}
          title={repeatTitle(rule)}
          detail={withAmount(
            repeatTiming(rule, today),
            formatMoney(rule.amountMinor, rule.currency),
          )}
          href="/money"
        />
      ))}
      {budgets.map((budget) => (
        <NeedLink
          key={budget.id}
          title={budget.categoryName}
          detail={withAmount("Over budget", amountOver(budget))}
          isUrgent
          href="/money"
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: MIN_TOUCH_SIZE, justifyContent: "center" },
  pressed: { opacity: 0.5 },
  title: { fontSize: 16, fontWeight: "600" },
});
