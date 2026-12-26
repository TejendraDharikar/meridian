import type { CalendarMonth } from "@/lib/dates";
import { Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH_SIZE, useColors } from "@/lib/theme";
import { getBudgetsNeedingAttention } from "./budget-warning";
import type { BudgetProgress } from "./types";
import { useBudgets } from "./use-budgets";

function describeAttention({ status, categoryName }: BudgetProgress): string {
  return status === "OVER" ? `${categoryName} is over budget` : `${categoryName} is near its limit`;
}

interface BudgetAlertProps {
  month: CalendarMonth;
  onShowBudgets: () => void;
}

/**
 * One line naming the budgets that are over or near their limit; pressing it shows them. Nothing
 * shows while loading, on error (Budgets shows that) or when every budget is on track.
 */
export function BudgetAlert({ month, onShowBudgets }: Readonly<BudgetAlertProps>) {
  const colors = useColors();
  const { data: budgets = [] } = useBudgets(month);
  const needingAttention = getBudgetsNeedingAttention(budgets);
  if (needingAttention.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Shows your budgets"
      onPress={onShowBudgets}
      style={styles.alert}
    >
      <Text style={[styles.text, { color: colors.warning }]}>
        {needingAttention.map(describeAttention).join(" · ")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  alert: { minHeight: MIN_TOUCH_SIZE, justifyContent: "center" },
  text: { fontSize: 15, fontWeight: "600" },
});
