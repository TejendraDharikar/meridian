import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { formatMoney } from "@/lib/money";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import type { Category, Transaction } from "./use-money";

const UNCATEGORISED = "Uncategorised";

const DELETE_ACTION = "delete";

interface TransactionRowProps {
  transaction: Transaction;
  category: Category | undefined;
  onDelete: (transaction: Transaction) => void;
}

/**
 * One transaction: category, note and amount. Income shows a plus and the accent colour; screen
 * readers hear "expense" or "income" in words, never the colour alone.
 */
export function TransactionRow({ transaction, category, onDelete }: Readonly<TransactionRowProps>) {
  const colors = useColors();
  const isIncome = transaction.type === "INCOME";
  const amount = formatMoney(transaction.amountMinor, transaction.currency);
  const name = category?.name ?? UNCATEGORISED;
  const kind = isIncome ? "income" : "expense";
  const sign = isIncome ? "+" : "−";
  const label = [name, kind, amount, transaction.note].filter(Boolean).join(", ");

  // Deleting money by mistake is easy on a phone, so it always asks first.
  const confirmDelete = () => {
    Alert.alert(`Delete this ${sign}${amount} ${kind}?`, transaction.note ?? name, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          onDelete(transaction);
        },
      },
    ]);
  };

  return (
    <Pressable
      accessible
      accessibilityLabel={label}
      accessibilityHint="Long press to delete"
      // A long press is hard to find with a screen reader; the action menu offers Delete too.
      accessibilityActions={[{ name: DELETE_ACTION, label: "Delete" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === DELETE_ACTION) confirmDelete();
      }}
      onLongPress={confirmDelete}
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
  amount: { fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});
