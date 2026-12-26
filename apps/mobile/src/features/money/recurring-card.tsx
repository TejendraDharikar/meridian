import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import type { CalendarDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { describeSchedule, describeTiming, ruleName } from "./recurrence-labels";
import { RecurringForm } from "./recurring-form";
import type { Category, RecurringTransaction } from "./types";
import { useDeleteRecurring, usePauseRecurring } from "./use-recurring";

const PAUSE_FAILED = "Could not save. Please try again.";
const DELETE_FAILED = "Could not delete. Please try again.";

interface RecurringCardProps {
  rule: RecurringTransaction;
  categories: readonly Category[];
  today: CalendarDate;
}

function RuleDetails({
  rule,
  category,
  today,
}: Readonly<{ rule: RecurringTransaction; category: Category | undefined; today: CalendarDate }>) {
  const colors = useColors();
  const isIncome = rule.type === "INCOME";
  const isActive = rule.status === "ACTIVE";
  const amount = formatMoney(rule.amountMinor, rule.currency);
  const timing = describeTiming(rule, today);
  const about = [rule.note ? category?.name : undefined, describeSchedule(rule)]
    .filter(Boolean)
    .join(" · ");
  const name = ruleName(rule, category);
  return (
    <View
      accessible
      accessibilityLabel={[name, isIncome ? "income" : "expense", amount, about, timing].join(", ")}
      style={[styles.details, !isActive && styles.quiet]}
    >
      <View style={styles.row}>
        <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
        <Text style={[styles.amount, { color: isIncome ? colors.accent : colors.ink }]}>
          {isIncome ? "+" : "−"}
          {amount}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={{ color: colors.inkMuted }}>{about}</Text>
        <Text style={[styles.timing, { color: colors.ink }]}>{timing}</Text>
      </View>
    </View>
  );
}

/** One repeating payment: what, how much, when next, with Edit, Pause or Resume, and Delete. */
export function RecurringCard({ rule, categories, today }: Readonly<RecurringCardProps>) {
  const pauseRule = usePauseRecurring();
  const deleteRule = useDeleteRecurring();
  const [isEditing, setIsEditing] = useState(false);
  const category = categories.find(({ id }) => id === rule.categoryId);
  const name = ruleName(rule, category);
  const isPaused = rule.status === "PAUSED";

  if (isEditing) {
    return (
      <RecurringForm
        currency={rule.currency}
        today={today}
        categories={categories}
        rule={rule}
        onClose={() => {
          setIsEditing(false);
        }}
      />
    );
  }
  return (
    <Card>
      <RuleDetails rule={rule} category={category} today={today} />
      {pauseRule.isError ? (
        <Notice message={requestErrorMessage(pauseRule.error, PAUSE_FAILED)} />
      ) : null}
      {deleteRule.isError ? (
        <Notice message={requestErrorMessage(deleteRule.error, DELETE_FAILED)} />
      ) : null}
      <View style={styles.actions}>
        <TextButton
          label="Edit"
          accessibilityLabel={`Edit ${name}`}
          onPress={() => {
            setIsEditing(true);
          }}
        />
        {rule.status === "ENDED" ? null : (
          <TextButton
            label={isPaused ? "Resume" : "Pause"}
            accessibilityLabel={`${isPaused ? "Resume" : "Pause"} ${name}`}
            isDisabled={pauseRule.isPending}
            onPress={() => {
              pauseRule.mutate({ ruleId: rule.id, isPaused: !isPaused });
            }}
          />
        )}
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${name}`}
          tone="danger"
          isDisabled={deleteRule.isPending}
          onPress={() => {
            confirmDelete(`Stop repeating ${name}?`, "Transactions already recorded stay.", () => {
              deleteRule.mutate(rule.id);
            });
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  details: { gap: SPACING.xs },
  quiet: { opacity: 0.7 },
  row: {
    flexDirection: "row",
    // Long names and large amounts move to the next line on a narrow phone.
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: SPACING.sm,
  },
  name: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
  amount: { fontSize: 16, fontWeight: "600" },
  timing: { fontWeight: "600" },
  actions: { flexDirection: "row", marginLeft: -SPACING.sm },
});
