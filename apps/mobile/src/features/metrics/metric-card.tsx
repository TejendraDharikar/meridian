import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { type CalendarDate, describeDay } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { currentStreak, describeGoal, describeStreak } from "./goals";
import { LogValue } from "./log-value";
import { MetricForm } from "./metric-form";
import { MetricHistory } from "./metric-history";
import { describeChange, formatMetricValue, getLatestEntries } from "./metric-values";
import type { Metric, MetricEntry } from "./types";
import { useRemoveEntry, useSaveEntry } from "./use-entry-writes";
import { useDeleteMetric, useUpdateMetric } from "./use-metrics";

const SAVE_FAILED = "Could not save that value. Please try again.";
const REMOVE_FAILED = "Could not remove that value. Please try again.";
const DELETE_FAILED = "Could not delete the metric. Please try again.";

interface MetricCardProps {
  metric: Metric;
  /** Oldest first; undefined while they load or when they failed to. */
  entries: readonly MetricEntry[] | undefined;
  hasLoadError: boolean;
  /** The day being logged. */
  day: CalendarDate;
  today: CalendarDate;
}

/** The value on the day shown, or the last one before it, and how it moved. */
function LatestValue({
  metric,
  latest,
  previous,
  today,
}: Readonly<{
  metric: Metric;
  latest: MetricEntry | undefined;
  previous: MetricEntry | undefined;
  today: CalendarDate;
}>) {
  const colors = useColors();
  if (!latest) return <Text style={{ color: colors.inkMuted }}>Nothing logged yet</Text>;
  const change = previous ? ` · ${describeChange(latest, previous, today)}` : "";
  return (
    <View>
      <Text style={[styles.value, { color: colors.ink }]}>
        {formatMetricValue(latest.value, metric.unit)}
      </Text>
      <Text style={{ color: colors.inkMuted }}>
        {describeDay(latest.date, today)}
        {change}
      </Text>
    </View>
  );
}

function MetricActions({
  metric,
  isHistoryOpen,
  onToggleHistory,
  onEdit,
}: Readonly<{
  metric: Metric;
  isHistoryOpen: boolean;
  onToggleHistory: () => void;
  onEdit: () => void;
}>) {
  const deleteMetric = useDeleteMetric();
  return (
    <>
      <View style={styles.actions}>
        <TextButton
          label={isHistoryOpen ? "Hide history" : "History"}
          accessibilityLabel={`${isHistoryOpen ? "Hide history" : "History"} of ${metric.name}`}
          onPress={onToggleHistory}
        />
        <TextButton label="Edit" accessibilityLabel={`Edit ${metric.name}`} onPress={onEdit} />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${metric.name}`}
          tone="danger"
          isDisabled={deleteMetric.isPending}
          onPress={() => {
            confirmDelete(
              `Delete ${metric.name}?`,
              "Every value logged for it is deleted too.",
              () => {
                deleteMetric.mutate(metric.id);
              },
            );
          }}
        />
      </View>
      {deleteMetric.isError ? (
        <Notice message={requestErrorMessage(deleteMetric.error, DELETE_FAILED)} />
      ) : null}
    </>
  );
}

/** One metric: its value, goal and streak, a field to log the day shown, and its history. */
export function MetricCard(props: Readonly<MetricCardProps>) {
  const { metric, entries, hasLoadError, day, today } = props;
  const colors = useColors();
  const saveEntry = useSaveEntry(metric.id);
  const removeEntry = useRemoveEntry(metric.id);
  const updateMetric = useUpdateMetric(metric.id);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    const close = () => {
      updateMetric.reset();
      setIsEditing(false);
    };
    return (
      <MetricForm
        metric={metric}
        save={updateMetric}
        onSubmit={(details) => {
          updateMetric.mutate(details, { onSuccess: close });
        }}
        onCancel={close}
      />
    );
  }

  const { latest, previous } = getLatestEntries(
    (entries ?? []).filter((entry) => entry.date <= day),
  );
  const streak = entries ? describeStreak(currentStreak(entries, today, metric)) : null;
  const goalAndStreak = [describeGoal(metric, metric.unit), streak].filter((part) => part !== null);
  const dayName = describeDay(day, today);

  return (
    <Card>
      <Heading size="card">{metric.name}</Heading>
      {entries ? (
        <View style={styles.valueRow}>
          <View style={styles.latest}>
            <LatestValue metric={metric} latest={latest} previous={previous} today={today} />
          </View>
          {latest?.date === day ? (
            <TextButton
              label="Remove"
              accessibilityLabel={`Remove ${metric.name} for ${dayName}`}
              tone="danger"
              isDisabled={removeEntry.isPending}
              onPress={() => {
                confirmDelete(
                  `Remove ${metric.name} for ${dayName}?`,
                  formatMetricValue(latest.value, metric.unit),
                  () => {
                    removeEntry.remove(day);
                  },
                );
              }}
            />
          ) : null}
        </View>
      ) : (
        <Text style={{ color: colors.inkMuted }}>
          {hasLoadError ? "Values could not load" : "Loading…"}
        </Text>
      )}
      {goalAndStreak.length > 0 ? (
        <Text style={[styles.goal, { color: colors.inkMuted }]}>{goalAndStreak.join(" · ")}</Text>
      ) : null}
      <LogValue
        // A new field per day, so a half-typed value never lands on another day.
        key={day}
        metric={metric}
        day={day}
        today={today}
        isSaving={saveEntry.isPending}
        onSave={(value, callbacks) => {
          saveEntry.save(day, value, callbacks);
        }}
      />
      {saveEntry.isError ? (
        <Notice message={requestErrorMessage(saveEntry.error, SAVE_FAILED)} />
      ) : null}
      {removeEntry.isError ? (
        <Notice message={requestErrorMessage(removeEntry.error, REMOVE_FAILED)} />
      ) : null}
      <MetricActions
        metric={metric}
        isHistoryOpen={isHistoryOpen}
        onToggleHistory={() => {
          setIsHistoryOpen(!isHistoryOpen);
        }}
        onEdit={() => {
          setIsEditing(true);
        }}
      />
      {isHistoryOpen && entries ? (
        <MetricHistory metric={metric} entries={entries} today={today} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  valueRow: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  latest: { flex: 1 },
  value: { fontSize: 24, fontWeight: "700" },
  goal: { fontSize: 14, fontWeight: "600" },
  // Lines the first button's text up with the text above it.
  actions: { flexDirection: "row", flexWrap: "wrap", marginLeft: -SPACING.sm },
});
