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

/** The month's income, spending and net, one card per currency used. */
export function MoneySummary({ totals }: Readonly<{ totals: readonly CurrencyTotals[] }>) {
  const colors = useColors();
  return (
    <>
      {totals.map(({ currency, incomeMinor, expenseMinor, netMinor }) => (
        <View
          key={currency}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Figure label="Income" value={formatMoney(incomeMinor, currency)} />
          <Figure label="Spent" value={formatMoney(expenseMinor, currency)} />
          <Figure label="Net" value={signedMoney(netMinor, currency)} />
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
  figure: { gap: SPACING.xs },
  value: { fontSize: 16, fontWeight: "600" },
});
