import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { LockedAmountsNote } from "@/features/money-lock/locked-amounts-note";
import { useIsMoneyLocked } from "@/features/money-lock/use-money-lock";
import { useToday } from "@/features/today/use-today";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { InsightList } from "./insight-list";
import { PERIOD_NOUNS, periodTitle, shiftPeriod, startOfPeriod } from "./periods";
import type { InsightPeriod } from "./types";
import { useInsights } from "./use-insights";
import { withoutMoney } from "./without-money";

const LOAD_FAILED = "Could not load your insights. Pull down to try again.";

const PERIOD_CHOICES = [
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
  { value: "YEAR", label: "Year" },
] as const;

interface InsightsScreenProps {
  /** How many weeks ago to open on; 0 is this week. */
  weeksAgo?: number;
}

/** Insights: a week, month or year across the whole app, next to the one before. */
export function InsightsScreen({ weeksAgo = 0 }: Readonly<InsightsScreenProps>) {
  const colors = useColors();
  const today = useToday();
  const [period, setPeriod] = useState<InsightPeriod>("WEEK");
  // Periods back from this one rather than a date, so the screen moves on with the calendar.
  const [offset, setOffset] = useState(-weeksAgo);
  const start = today ? shiftPeriod(period, startOfPeriod(period, today), offset) : undefined;
  const insights = useInsights(period, start);
  const isMoneyLocked = useIsMoneyLocked();
  const noun = PERIOD_NOUNS[period];

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={insights.isRefetching}
            onRefresh={() => void insights.refetch()}
          />
        }
      >
        {today && start ? (
          <PeriodSwitcher
            label={periodTitle(period, start, today)}
            previousLabel={`Previous ${noun}`}
            nextLabel={`Next ${noun}`}
            isNextDisabled={offset === 0}
            onPrevious={() => {
              setOffset(offset - 1);
            }}
            onNext={() => {
              setOffset(offset + 1);
            }}
          />
        ) : null}
        <ChoiceGroup
          label="Period"
          choices={PERIOD_CHOICES}
          value={period}
          onChange={(chosen) => {
            setPeriod(chosen);
            setOffset(0);
          }}
        />
        {offset === 0 ? null : (
          <Button
            label={`This ${noun}`}
            variant="secondary"
            onPress={() => {
              setOffset(0);
            }}
          />
        )}
        <OfflineNotice />
        {insights.error ? (
          <Notice message={requestErrorMessage(insights.error, LOAD_FAILED)} />
        ) : null}
        <LockedAmountsNote />
        {insights.data && today ? (
          // Faded while it still shows the period before.
          <View style={insights.isPlaceholderData && styles.outOfDate}>
            <InsightList
              insights={isMoneyLocked ? withoutMoney(insights.data) : insights.data}
              today={today}
            />
          </View>
        ) : null}
        {insights.data || insights.error ? null : (
          <Text style={{ color: colors.inkMuted }}>Loading…</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
  outOfDate: { opacity: 0.5 },
});
