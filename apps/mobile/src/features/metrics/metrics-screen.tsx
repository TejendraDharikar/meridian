import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { useMe, useToday } from "@/features/today/use-today";
import { addDays, describeDay } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { AddMetric } from "./add-metric";
import { countLogged } from "./log-cadence";
import { MetricCard } from "./metric-card";
import { firstLoadedDay, useInvalidateMetrics, useMetrics, useRecentEntries } from "./use-metrics";

const LOAD_FAILED = "Could not load your metrics. Pull down to try again.";
const VALUES_FAILED = "Some values could not be loaded. Pull down to try again.";

function describeLogged({ done, total }: { done: number; total: number }): string {
  return total === 0 ? "Nothing to log" : `${String(done)} of ${String(total)} logged`;
}

/** Metrics: a card each to log a day's value, today first; the arrows step to earlier days. */
export function MetricsScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  // Days back from today rather than a date, so the screen moves on by itself after midnight.
  const [daysBack, setDaysBack] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const scrollView = useRef<ScrollViewInstance>(null);
  // Set when the library is opened: it appears below its button, often off the screen.
  const shouldShowLibrary = useRef(false);
  const metrics = useMetrics();
  const items = metrics.data ?? [];
  const recent = useRecentEntries(
    items.map((metric) => metric.id),
    today,
  );
  const invalidateMetrics = useInvalidateMetrics();
  const day = today ? addDays(today, -daysBack) : undefined;
  const logs = items.map((metric, index) => ({ metric, entries: recent[index]?.entries ?? [] }));
  const error = me.error ?? metrics.error;
  const isLoaded = metrics.data !== undefined && today !== undefined && day !== undefined;

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          ref={scrollView}
          contentContainerStyle={styles.content}
          // Without this, the first tap on Log only closes the keyboard.
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={metrics.isRefetching}
              onRefresh={() => {
                void me.refetch();
                void invalidateMetrics();
              }}
            />
          }
        >
          <Heading size="screen">Metrics</Heading>
          <OfflineNotice />
          <WaitingSaves />
          {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
          {recent.some(({ hasLoadError }) => hasLoadError) ? (
            <Notice message={VALUES_FAILED} />
          ) : null}
          {isLoaded && items.length > 0 ? (
            <>
              <PeriodSwitcher
                isCompact
                label={describeDay(day, today)}
                previousLabel="Previous day"
                nextLabel="Next day"
                isNextDisabled={daysBack === 0}
                isPreviousDisabled={day <= firstLoadedDay(today)}
                onPrevious={() => {
                  setDaysBack(daysBack + 1);
                }}
                onNext={() => {
                  setDaysBack(daysBack - 1);
                }}
              />
              <Text style={[styles.progress, { color: colors.ink }]}>
                {describeLogged(countLogged(logs, day))}
              </Text>
              {items.map((metric, index) => (
                <MetricCard
                  key={metric.id}
                  metric={metric}
                  entries={recent[index]?.entries}
                  hasLoadError={recent[index]?.hasLoadError ?? false}
                  day={day}
                  today={today}
                />
              ))}
              <Button
                label={isAdding ? "Close the library" : "Add a metric"}
                variant="secondary"
                onPress={() => {
                  shouldShowLibrary.current = !isAdding;
                  setIsAdding(!isAdding);
                }}
              />
            </>
          ) : null}
          {isLoaded && items.length === 0 ? (
            <Text style={{ color: colors.inkMuted }}>
              No metrics yet. Pick some below or make your own, and log a value each day.
            </Text>
          ) : null}
          {isLoaded && (isAdding || items.length === 0) ? (
            <View
              onLayout={({ nativeEvent }) => {
                if (!shouldShowLibrary.current) return;
                shouldShowLibrary.current = false;
                scrollView.current?.scrollTo({ y: nativeEvent.layout.y, animated: true });
              }}
            >
              <AddMetric
                metrics={items}
                onAdded={() => {
                  setIsAdding(true);
                }}
              />
            </View>
          ) : null}
          {isLoaded || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
  progress: { fontSize: 16, fontWeight: "600", textAlign: "center" },
});
