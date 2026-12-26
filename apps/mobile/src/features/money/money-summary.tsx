import type { components } from "@meridian/contract";
import { StyleSheet, Text, View } from "react-native";
import { formatMoney } from "@/lib/money";
import { RADIUS, SPACING, useColors } from "@/lib/theme";

type CurrencyTotals = components["schemas"]["CurrencyTotals"];

function signedMoney(amountMinor: number, currency: string): string {
  const sign = amountMinor < 0 ? "−" : amountMinor > 0 ? "+" : "";
  return `${sign}${formatMoney(Math.abs(amountMinor), currency)}`;
}

function Figure({ label, value }: Readonly<{ label: string; value: string }>) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label} ${value}`} style={styles.figure}>
      <Text style={{ color: colors.inkMuted }}>{label}</Text>
      <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
    </View>
  );
}

const PERCENT = 100;

/** Copied from the website's trend-summary.ts: the share of income kept, or null without income. */
function savingsRatePercent({ incomeMinor, netMinor }: CurrencyTotals): number | null {
  return incomeMinor <= 0 ? null : Math.round((netMinor / incomeMinor) * PERCENT);
}

function SavedShare({
  totals,
  isRunning,
}: Readonly<{ totals: CurrencyTotals; isRunning: boolean }>) {
  const colors = useColors();
  const percent = savingsRatePercent(totals);
  if (percent === null || percent < 0) return null;
  return (
    <Text style={[styles.saved, { color: colors.inkMuted }]}>
      {percent}% of income saved{isRunning ? " so far" : ""}
    </Text>
  );
}

/** The month's income, spending and net, one card per currency used. */
export function MoneySummary({
  totals,
  isRunning,
}: Readonly<{ totals: readonly CurrencyTotals[]; isRunning: boolean }>) {
  const colors = useColors();
  return (
    <>
      {totals.map((total) => (
        <View
          key={total.currency}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Figure label="Income" value={formatMoney(total.incomeMinor, total.currency)} />
          <Figure label="Spent" value={formatMoney(total.expenseMinor, total.currency)} />
          <Figure label="Net" value={signedMoney(total.netMinor, total.currency)} />
          <SavedShare totals={total} isRunning={isRunning} />
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    // Large amounts or large text do not fit side by side, so figures move to the next line.
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  saved: { width: "100%" },
  figure: { gap: SPACING.xs },
  value: { fontSize: 16, fontWeight: "600" },
});
