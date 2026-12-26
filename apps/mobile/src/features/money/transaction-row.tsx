import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  chooseEntryAction,
  ENTRY_ACCESSIBILITY_ACTIONS,
  runEntryAccessibilityAction,
  type EntryActions,
} from "@/components/entry-actions";
import { formatMoney } from "@/lib/money";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import type { Category, Transaction } from "./types";

const UNCATEGORISED = "Uncategorised";

interface TransactionRowProps extends EntryActions {
  transaction: Transaction;
  category: Category | undefined;
  /** E.g. "Repeats monthly", for one that a repeating payment recorded. */
  tag?: string | undefined;
}

/**
 * One transaction: category, note and amount. Income shows a plus and the accent colour; screen
 * readers hear "expense" or "income" in words, never the colour alone.
 */
export function TransactionRow({
  transaction,
  category,
  tag,
  ...actions
}: Readonly<TransactionRowProps>) {
  const colors = useColors();
  const isIncome = transaction.type === "INCOME";
  const amount = formatMoney(transaction.amountMinor, transaction.currency);
  const name = category?.name ?? UNCATEGORISED;
  const kind = isIncome ? "income" : "expense";
  const sign = isIncome ? "+" : "−";
  const label = [name, kind, amount, transaction.note, tag].filter(Boolean).join(", ");

  const heading = transaction.note ?? name;
  const confirmTitle = `Delete this ${sign}${amount} ${kind}?`;

  return (
    <Pressable
      accessible
      accessibilityLabel={label}
      accessibilityHint="Long press to edit or delete"
      accessibilityActions={ENTRY_ACCESSIBILITY_ACTIONS}
      onAccessibilityAction={(event) => {
        runEntryAccessibilityAction(event, heading, confirmTitle, actions);
      }}
      onLongPress={() => {
        chooseEntryAction(heading, confirmTitle, actions);
      }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.text}>
        <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
        {transaction.note ? (
          <Text numberOfLines={1} style={{ color: colors.inkMuted }}>
            {transaction.note}
          </Text>
        ) : null}
        {tag ? <Text style={[styles.tag, { color: colors.inkMuted }]}>{tag}</Text> : null}
      </View>
      <Text style={[styles.amount, { color: isIncome ? colors.accent : colors.ink }]}>
        {sign}
        {amount}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
    minHeight: MIN_TOUCH_SIZE,
  },
  text: { flex: 1, gap: SPACING.xs },
  name: { fontSize: 16 },
  tag: { fontSize: 13, fontWeight: "600" },
  amount: { fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});
