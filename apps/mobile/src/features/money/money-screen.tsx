import { useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { LogoutButton } from "@/features/auth/logout-button";
import { useMe, useToday } from "@/features/today/use-today";
import { formatMonth, monthOf } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { AddTransactionForm } from "./add-transaction-form";
import { MoneySummary } from "./money-summary";
import { dayHeading, formatDayNet, groupByDay } from "./transaction-days";
import { TransactionRow } from "./transaction-row";
import { useDeleteTransaction, useTransactionsWithWaitingSaves } from "./use-transaction-writes";
import { useCategoriesById, useMonthSummary, useMonthTransactions } from "./use-money";

const DELETE_FAILED = "Could not delete the transaction. Please try again.";
const LOAD_FAILED = "Could not load this month's money. Pull down to try again.";

/** This month's totals and transactions, by day. Log out lives here until there is a settings screen. */
export function MoneyScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  const [isAdding, setIsAdding] = useState(false);
  const month = today ? monthOf(today) : undefined;
  const summary = useMonthSummary(month);
  const deleteTransaction = useDeleteTransaction();
  const transactions = useMonthTransactions(month);
  const categories = useCategoriesById();
  const loaded = useMemo(
    () => transactions.data?.pages.flatMap((page) => page.items),
    [transactions.data],
  );
  const shown = useTransactionsWithWaitingSaves(month, loaded);
  const items = shown ?? [];
  const sections = groupByDay(items).map((day) => ({
    title: today ? dayHeading(day.date, today) : day.date,
    net: formatDayNet(day.transactions),
    data: day.transactions,
  }));
  const error = summary.error ?? transactions.error ?? categories.error;
  const isRefreshing = summary.isRefetching || transactions.isRefetching;

  const refresh = () => {
    void summary.refetch();
    void transactions.refetch();
    void categories.refetch();
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <SectionList
        testID="transactions"
        sections={sections}
        keyExtractor={(transaction) => transaction.id}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            category={item.categoryId ? categories.data?.get(item.categoryId) : undefined}
            onDelete={(transaction) => {
              deleteTransaction.remove(transaction);
            }}
          />
        )}
        renderSectionHeader={({ section }) => (
          <View style={styles.dayHeader}>
            <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.ink }]}>
              {section.title}
            </Text>
            <Text style={{ color: colors.inkMuted }}>{section.net}</Text>
          </View>
        )}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        // The add form opens with the keyboard up; without this, the first tap on a button or
        // choice only closes the keyboard.
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
        onEndReached={() => {
          if (transactions.hasNextPage && !transactions.isFetchingNextPage) {
            void transactions.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              Money
            </Text>
            {month ? <Text style={{ color: colors.inkMuted }}>{formatMonth(month)}</Text> : null}
            <OfflineNotice />
            <WaitingSaves />
            {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
            {deleteTransaction.isError ? (
              <Notice message={requestErrorMessage(deleteTransaction.error, DELETE_FAILED)} />
            ) : null}
            {summary.data ? <MoneySummary totals={summary.data} /> : null}
            {today && me.data && isAdding ? (
              <AddTransactionForm
                date={today}
                currency={me.data.currency}
                categories={[...(categories.data?.values() ?? [])]}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {today && me.data && !isAdding ? (
              <Button
                label="Add transaction"
                onPress={() => {
                  setIsAdding(true);
                }}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          error && !transactions.data ? undefined : (
            <Text style={{ color: colors.inkMuted }}>
              {shown ? "No transactions this month yet." : "Loading…"}
            </Text>
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {transactions.isFetchingNextPage ? (
              <Text style={{ color: colors.inkMuted }}>Loading more…</Text>
            ) : null}
            <LogoutButton />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.sm },
  header: { gap: SPACING.sm, marginBottom: SPACING.sm },
  title: { fontSize: 28, fontWeight: "700" },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: SPACING.md,
  },
  dayTitle: { fontSize: 17, fontWeight: "600" },
  footer: { marginTop: SPACING.lg, gap: SPACING.md },
});
