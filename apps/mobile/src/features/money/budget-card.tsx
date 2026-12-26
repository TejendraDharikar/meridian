import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Notice } from "@/components/notice";
import { ProgressBar } from "@/components/progress-bar";
import { TextButton } from "@/components/text-button";
import { formatMoney } from "@/lib/money";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors, type Colors } from "@/lib/theme";
import { BudgetForm } from "./budget-form";
import type { BudgetProgress, BudgetStatus } from "./types";
import { useDeleteBudget } from "./use-budgets";

const DELETE_FAILED = "Could not delete the budget. Please try again.";

const STATUS_LABELS: Record<BudgetStatus, string> = {
  ON_TRACK: "On track",
  NEAR: "Near the limit",
  OVER: "Over budget",
};

function statusColors(status: BudgetStatus, colors: Colors): { bar: string; text: string } {
  if (status === "OVER") return { bar: colors.danger, text: colors.danger };
  if (status === "NEAR") return { bar: colors.highlight, text: colors.warning };
  return { bar: colors.accent, text: colors.inkMuted };
}

/** "NPR 2,000.00 left", or "NPR 500.00 over" once the limit is passed. */
function describeRemaining({ remainingMinor, currency }: BudgetProgress): string {
  const amount = formatMoney(Math.abs(remainingMinor), currency);
  return remainingMinor < 0 ? `${amount} over` : `${amount} left`;
}

function BudgetProgressView({ budget }: Readonly<{ budget: BudgetProgress }>) {
  const colors = useColors();
  const { bar, text } = statusColors(budget.status, colors);
  const status = STATUS_LABELS[budget.status];
  const limit = formatMoney(budget.amountMinor, budget.currency);
  const used = `${formatMoney(budget.spentMinor, budget.currency)} of ${limit}`;
  const remaining = describeRemaining(budget);
  return (
    <View
      accessible
      accessibilityLabel={[budget.categoryName, status, used, remaining].join(", ")}
      style={styles.progress}
    >
      <View style={styles.row}>
        <Text style={[styles.name, { color: colors.ink }]}>{budget.categoryName}</Text>
        <Text style={[styles.status, { color: text }]}>{status}</Text>
      </View>
      <ProgressBar share={budget.spentMinor / budget.amountMinor} color={bar} />
      <View style={styles.row}>
        <Text style={{ color: colors.inkMuted }}>{used}</Text>
        <Text style={[styles.status, { color: text }]}>{remaining}</Text>
      </View>
    </View>
  );
}

/** One budget: how much of its limit the month used, with Edit and Delete. */
export function BudgetCard({ budget }: Readonly<{ budget: BudgetProgress }>) {
  const deleteBudget = useDeleteBudget();
  const [isEditing, setIsEditing] = useState(false);
  const name = `the ${budget.categoryName} budget`;

  if (isEditing) {
    return (
      <BudgetForm
        currency={budget.currency}
        categories={[]}
        budget={budget}
        onClose={() => {
          setIsEditing(false);
        }}
      />
    );
  }
  return (
    <Card>
      <BudgetProgressView budget={budget} />
      {deleteBudget.isError ? (
        <Notice message={requestErrorMessage(deleteBudget.error, DELETE_FAILED)} />
      ) : null}
      <View style={styles.actions}>
        <TextButton
          label="Edit"
          accessibilityLabel={`Edit ${name}`}
          onPress={() => {
            setIsEditing(true);
          }}
        />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${name}`}
          tone="danger"
          isDisabled={deleteBudget.isPending}
          onPress={() => {
            confirmDelete(`Delete ${name}?`, "Your transactions stay.", () => {
              deleteBudget.mutate(budget.id);
            });
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  progress: { gap: SPACING.sm },
  row: {
    flexDirection: "row",
    // Large amounts do not fit side by side on a narrow phone, so they move to the next line.
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: SPACING.sm,
  },
  name: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
  status: { fontWeight: "600" },
  actions: { flexDirection: "row", marginLeft: -SPACING.sm },
});
