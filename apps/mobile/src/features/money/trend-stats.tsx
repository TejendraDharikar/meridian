import { StyleSheet, Text, View } from "react-native";
import { formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { RADIUS, SPACING, useColors } from "@/lib/theme";
import { bestMonth, savingsRatePercent } from "./trend-summary";
import type { MoneyTrend } from "./types";

const NOT_AVAILABLE = "—";

interface StatTileProps {
  label: string;
  value: string;
  detail: string;
}

function StatTile({ label, value, detail }: Readonly<StatTileProps>) {
  const colors = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}, ${detail}`}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Text style={{ color: colors.inkMuted }}>{label}</Text>
      <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
      <Text style={[styles.detail, { color: colors.inkMuted }]}>{detail}</Text>
    </View>
  );
}

/** Average income and spending, how much of the income was kept, and the best month. */
export function TrendStats({ trend }: Readonly<{ trend: MoneyTrend }>) {
  const format = (amount: number) => formatMoney(amount, trend.currency);
  const rate = savingsRatePercent(trend.totals);
  const best = bestMonth(trend.months);
  return (
    <View style={styles.tiles}>
      <StatTile
        label="Average income"
        value={format(trend.averageIncomeMinor)}
        detail="per month"
      />
      <StatTile
        label="Average spent"
        value={format(trend.averageExpenseMinor)}
        detail="per month"
      />
      <StatTile
        label="Savings rate"
        value={rate === null ? NOT_AVAILABLE : `${String(rate)}%`}
        detail={
          rate === null ? "No income in this period" : `${format(trend.totals.netMinor)} kept`
        }
      />
      <StatTile
        label="Best month"
        value={best ? formatMonth(best.month) : NOT_AVAILABLE}
        detail={best ? `${format(best.netMinor)} net` : "No transactions yet"}
      />
    </View>
  );
}

/** Two tiles fit side by side on most phones; on a narrow one, or with large text, they stack. */
const MIN_TILE_WIDTH = 150;

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: MIN_TILE_WIDTH,
    gap: SPACING.xs,
    padding: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  value: { fontSize: 17, fontWeight: "700" },
  detail: { fontSize: 13 },
});
