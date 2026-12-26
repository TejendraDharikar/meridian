import { useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { useMe, useToday } from "@/features/today/use-today";
import { addMonths, formatMonth, monthOf } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { TransactionForm } from "./transaction-form";
import { MonthCharts } from "./month-charts";
import { MoneySummary } from "./money-summary";
import { dayHeading, formatDayNet, groupByDay } from "./transaction-days";
import { TransactionRow } from "./transaction-row";
import { useDeleteTransaction, useTransactionsWithWaitingSaves } from "./use-transaction-writes";
import {
  useCategoriesById,
  useMoneyDays,
  useMonthSummary,
  useMonthTransactions,
  useSpendByCategory,
  type Transaction,
} from "./use-money";

const DELETE_FAILED = "Could not delete the transaction. Please try again.";
const LOAD_FAILED = "Could not load this month's money. Pull down to try again.";

/**
 * A month's totals and transactions, by day, this month first; the arrows step through others.
 */
export function MoneyScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | undefined>();
  // Months from this one rather than a month, so the screen moves on by itself with the calendar.
  const [monthOffset, setMonthOffset] = useState(0);
  const month = today ? addMonths(monthOf(today), monthOffset) : undefined;
  const isThisMonth = monthOffset === 0;
  const summary = useMonthSummary(month);
  const spending = useSpendByCategory(month);
  const days = useMoneyDays(month);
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

  const showMonth = (offset: number) => {
    setIsAdding(false);
    setEditing(undefined);
    setMonthOffset(offset);
  };

  const refresh = () => {
    void summary.refetch();
    void transactions.refetch();
    void categories.refetch();
    void spending.refetch();
    void days.refetch();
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
            onEdit={() => {
              setIsAdding(false);
              setEditing(item);
            }}
            onDelete={() => {
              deleteTransaction.remove(item);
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
            {month ? (
              <PeriodSwitcher
                label={formatMonth(month)}
                previousLabel="Previous month"
                nextLabel="Next month"
                onPrevious={() => {
                  showMonth(monthOffset - 1);
                }}
                onNext={() => {
                  showMonth(monthOffset + 1);
                }}
              />
            ) : (
              <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
                Money
              </Text>
            )}
            {isThisMonth ? null : (
              <Button
                label="This month"
                variant="secondary"
                onPress={() => {
                  showMonth(0);
                }}
              />
            )}
            <OfflineNotice />
            <WaitingSaves />
            {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
            {deleteTransaction.isError ? (
              <Notice message={requestErrorMessage(deleteTransaction.error, DELETE_FAILED)} />
            ) : null}
            {summary.data ? <MoneySummary totals={summary.data} isRunning={isThisMonth} /> : null}
            {today && me.data && editing ? (
              <TransactionForm
                // A new form per transaction, so its fields start from that transaction.
                key={editing.id}
                date={today}
                currency={me.data.currency}
                transaction={editing}
                categories={[...(categories.data?.values() ?? [])]}
                onClose={() => {
                  setEditing(undefined);
                }}
              />
            ) : null}
            {/* New transactions go on today's date, so they are added from this month only. */}
            {isThisMonth && today && me.data && isAdding ? (
              <TransactionForm
                date={today}
                currency={me.data.currency}
                categories={[...(categories.data?.values() ?? [])]}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {isThisMonth && today && me.data && !isAdding && !editing ? (
              <Button
                label="Add transaction"
                onPress={() => {
                  setIsAdding(true);
                }}
              />
            ) : null}
            {month && today ? <MonthCharts month={month} today={today} /> : null}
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
