import { Pressable, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { type CalendarMonth, formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { MIN_TOUCH_SIZE, SPACING, useColors } from "@/lib/theme";
import type { MoneyTrend } from "./types";

interface TrendMonthsProps {
  trend: MoneyTrend;
  onSelectMonth: (month: CalendarMonth) => void;
}

/** Every month's income, spending and net, newest first. Pressing one shows its transactions. */
export function TrendMonths({ trend, onSelectMonth }: Readonly<TrendMonthsProps>) {
  const colors = useColors();
  const format = (amount: number) => formatMoney(amount, trend.currency);
  return (
    <Card>
      <Heading size="card">Month by month</Heading>
      {[...trend.months].reverse().map(({ month, incomeMinor, expenseMinor, netMinor }) => {
        const name = formatMonth(month);
        const flows = `Income ${format(incomeMinor)} · Spent ${format(expenseMinor)}`;
        const net = `Net ${format(netMinor)}`;
        return (
          <Pressable
            key={month}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${flows}, ${net}`}
            accessibilityHint="Shows this month's transactions"
            onPress={() => {
              onSelectMonth(month);
            }}
            style={({ pressed }) => [
              styles.month,
              { borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.row}>
              <Text style={[styles.name, { color: colors.accent }]}>{name}</Text>
              <Text style={[styles.name, { color: netMinor < 0 ? colors.danger : colors.ink }]}>
                {net}
              </Text>
            </View>
            <Text style={{ color: colors.inkMuted }}>{flows}</Text>
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  month: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: "center",
    gap: SPACING.xs,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
  },
  row: {
    flexDirection: "row",
    // Large amounts move to the next line on a narrow phone.
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: SPACING.sm,
  },
  name: { fontSize: 15, fontWeight: "600" },
  pressed: { opacity: 0.6 },
});
