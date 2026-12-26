import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { ProgressBar } from "@/components/progress-bar";
import { formatMoney } from "@/lib/money";
import { SPACING, useColors } from "@/lib/theme";
import { shareOfSpendingPercent } from "./trend-summary";
import type { MoneyTrend } from "./types";
import { useCategoriesById } from "./use-money";

const UNCATEGORISED = "Uncategorised";
const PERCENT = 100;

/** The period's largest spending categories, each with its share of all spending. */
export function TrendTopCategories({ trend }: Readonly<{ trend: MoneyTrend }>) {
  const colors = useColors();
  const categories = useCategoriesById();
  if (trend.topCategories.length === 0) return null;
  return (
    <Card>
      <Heading size="card">Where the money went</Heading>
      {trend.topCategories.map(({ categoryId, categoryName, amountMinor }) => {
        const percent = shareOfSpendingPercent(amountMinor, trend.totals.expenseMinor);
        const name = categoryName ?? UNCATEGORISED;
        const amount = `${formatMoney(amountMinor, trend.currency)} · ${String(percent)}%`;
        const category = categoryId ? categories.data?.get(categoryId) : undefined;
        return (
          <View
            key={categoryId ?? UNCATEGORISED}
            accessible
            accessibilityLabel={`${name}, ${amount}`}
            style={styles.category}
          >
            <View style={styles.row}>
              <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
              <Text style={{ color: colors.inkMuted }}>{amount}</Text>
            </View>
            <ProgressBar share={percent / PERCENT} color={category?.color ?? colors.planDone} />
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  category: { gap: SPACING.xs, paddingVertical: SPACING.xs },
  row: {
    flexDirection: "row",
    // A long name and a large amount do not fit side by side on a narrow phone.
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: SPACING.sm,
  },
  name: { flexShrink: 1, fontSize: 15, fontWeight: "600" },
});
