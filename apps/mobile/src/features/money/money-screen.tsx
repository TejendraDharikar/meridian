import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { useMe, useToday } from "@/features/today/use-today";
import { addMonths, formatMonth, monthOf, monthsBetween, type CalendarMonth } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { BudgetAlert } from "./budget-alert";
import { BudgetsView } from "./budgets-view";
import { MonthCharts } from "./month-charts";
import { MoneySummary } from "./money-summary";
import { dayHeading, formatDayNet, groupByDay } from "./transaction-days";
import { RecurringView } from "./recurring-view";
import { repeatsTag } from "./recurrence-labels";
import { TransactionForm } from "./transaction-form";
import { TransactionRow } from "./transaction-row";
import { TrendsView } from "./trends-view";
import type { Transaction } from "./types";
import { useDeleteTransaction, useTransactionsWithWaitingSaves } from "./use-transaction-writes";
import { moneyKeys, useCategoriesById, useMonthSummary, useMonthTransactions } from "./use-money";
import {
  useApplyDueRepeats,
  useApplyDueRepeatsOnOpen,
  useRecurringTransactions,
} from "./use-recurring";

const DELETE_FAILED = "Could not delete the transaction. Please try again.";
const LOAD_FAILED = "Could not load this month's money. Pull down to try again.";

const VIEW_CHOICES = [
  { value: "transactions", label: "Transactions" },
  { value: "budgets", label: "Budgets" },
  { value: "repeating", label: "Repeating" },
  { value: "trends", label: "Trends" },
] as const;
type MoneyView = (typeof VIEW_CHOICES)[number]["value"];

/**
 * A month's totals, this month first; the arrows step through others. Below them, one view at a
 * time: the transactions by day, the budgets, what repeats, or the months compared.
 */
export function MoneyScreen() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const me = useMe();
  const today = useToday();
  const [view, setView] = useState<MoneyView>("transactions");
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | undefined>();
  // Months from this one rather than a month, so the screen moves on by itself with the calendar.
  const [monthOffset, setMonthOffset] = useState(0);
  const month = today ? addMonths(monthOf(today), monthOffset) : undefined;
  const isThisMonth = monthOffset === 0;
  const summary = useMonthSummary(month);
  const deleteTransaction = useDeleteTransaction();
  const transactions = useMonthTransactions(month);
  const categories = useCategoriesById();
  const rules = useRecurringTransactions();
  const applyDueRepeats = useApplyDueRepeats();
  useApplyDueRepeatsOnOpen(today);
  const loaded = useMemo(
    () => transactions.data?.pages.flatMap((page) => page.items),
    [transactions.data],
  );
  const shown = useTransactionsWithWaitingSaves(month, loaded);
  const items = shown ?? [];
  const isListShown = view === "transactions";
  const sections = groupByDay(isListShown ? items : []).map((day) => ({
    title: today ? dayHeading(day.date, today) : day.date,
    net: formatDayNet(day.transactions),
    data: day.transactions,
  }));
  const error = summary.error ?? transactions.error ?? categories.error;
  const isRefreshing = summary.isRefetching || transactions.isRefetching;

  const closeForms = () => {
    setIsAdding(false);
    setEditing(undefined);
  };

  const showMonth = (offset: number) => {
    closeForms();
    setMonthOffset(offset);
  };

  const showView = (chosen: MoneyView) => {
    closeForms();
    setView(chosen);
  };

  const repeatsTagOf = ({ recurringTransactionId }: Transaction) => {
    const rule = rules.data?.find(({ id }) => id === recurringTransactionId);
    return rule && repeatsTag(rule.frequency);
  };

  const showTransactionsOf = (chosen: CalendarMonth) => {
    if (today) showMonth(monthsBetween(monthOf(today), chosen));
    setView("transactions");
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: moneyKeys.all });
    void queryClient.invalidateQueries({ queryKey: moneyKeys.categories });
    // Refreshes the rules too, once it has recorded what is due.
    applyDueRepeats.mutate();
  };

  return (
    <SafeAreaView
      // No bottom edge: the tab bar keeps clear of it, and it grows by the keyboard's height.
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <SectionList
        testID="transactions"
        sections={sections}
        keyExtractor={(transaction) => transaction.id}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            category={item.categoryId ? categories.data?.get(item.categoryId) : undefined}
            tag={repeatsTagOf(item)}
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
          if (isListShown && transactions.hasNextPage && !transactions.isFetchingNextPage) {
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
            {month ? (
              <BudgetAlert
                month={month}
                onShowBudgets={() => {
                  showView("budgets");
                }}
              />
            ) : null}
            <ChoiceGroup label="Show" choices={VIEW_CHOICES} value={view} onChange={showView} />
            {month && me.data && view === "budgets" ? (
              <BudgetsView month={month} currency={me.data.currency} />
            ) : null}
            {today && me.data && view === "repeating" ? (
              <RecurringView currency={me.data.currency} today={today} />
            ) : null}
            {month && view === "trends" ? (
              <TrendsView
                month={month}
                isMonthInProgress={isThisMonth}
                onSelectMonth={showTransactionsOf}
              />
            ) : null}
            {today && me.data && editing ? (
              <TransactionForm
                // A new form per transaction, so its fields start from that transaction.
                key={editing.id}
                today={today}
                currency={me.data.currency}
                transaction={editing}
                categories={[...(categories.data?.values() ?? [])]}
                onClose={() => {
                  setEditing(undefined);
                }}
              />
            ) : null}
            {/* New transactions start on today's date, so they are added from this month only. */}
            {isThisMonth && today && me.data && isAdding ? (
              <TransactionForm
                today={today}
                currency={me.data.currency}
                categories={[...(categories.data?.values() ?? [])]}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {isListShown && isThisMonth && today && me.data && !isAdding && !editing ? (
              <Button
                label="Add transaction"
                onPress={() => {
                  setIsAdding(true);
                }}
              />
            ) : null}
            {isListShown && month && today ? <MonthCharts month={month} today={today} /> : null}
          </View>
        }
        ListEmptyComponent={
          !isListShown || (error && !transactions.data) ? undefined : (
            <Text style={{ color: colors.inkMuted }}>
              {shown ? "No transactions this month yet." : "Loading…"}
            </Text>
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {isListShown && transactions.isFetchingNextPage ? (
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
