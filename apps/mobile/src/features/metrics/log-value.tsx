import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Celebration } from "@/components/celebration";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { type CalendarDate, describeDay, formatShortDate } from "@/lib/dates";
import type { SendOrQueueCallbacks } from "@/lib/offline-writes";
import { SPACING, useColors } from "@/lib/theme";
import { hasGoal, meetsGoal } from "./goals";
import { parseMetricValue } from "./metric-values";
import type { Metric } from "./types";

const NOT_A_NUMBER = "Enter a number, such as 7.5";

/** "Today's Sleep", "Yesterday's Sleep" or "Sleep on Fri 25 Dec". */
function fieldLabel(name: string, day: CalendarDate, today: CalendarDate): string {
  const dayName = describeDay(day, today);
  const isShortDate = dayName === formatShortDate(day);
  return isShortDate ? `${name} on ${dayName}` : `${dayName}'s ${name}`;
}

interface LogValueProps {
  metric: Metric;
  day: CalendarDate;
  today: CalendarDate;
  isSaving: boolean;
  onSave: (value: number, callbacks: SendOrQueueCallbacks) => void;
}

/** Logs one day's value, and celebrates when it reaches the goal. Render it with the day as key. */
export function LogValue({ metric, day, today, isSaving, onSave }: Readonly<LogValueProps>) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  // Goes up each time a value reaches the goal, which replays the confetti; 0 hides it.
  const [goalsReached, setGoalsReached] = useState(0);

  const submit = () => {
    if (isSaving) return;
    const value = parseMetricValue(text);
    setError(value === null ? NOT_A_NUMBER : undefined);
    if (value === null) return;
    // The card shows the value at once, so the field is ready for a correction.
    setText("");
    onSave(value, {
      onDone: () => {
        const isReached = hasGoal(metric) && meetsGoal(value, metric);
        setGoalsReached((count) => (isReached ? count + 1 : 0));
      },
      onError: () => {
        // Given back to try again, unless something else was typed meanwhile.
        setText((typed) => (typed === "" ? text : typed));
      },
    });
  };

  return (
    <View style={styles.log}>
      <View style={styles.row}>
        <View style={styles.field}>
          <TextField
            label={fieldLabel(metric.name, day, today)}
            value={text}
            placeholder={metric.unit ?? "Value"}
            keyboardType="numeric"
            onChangeText={setText}
            onSubmitEditing={submit}
          />
        </View>
        <Button
          label="Log"
          accessibilityLabel={`Log ${metric.name}`}
          isDisabled={isSaving}
          onPress={submit}
        />
      </View>
      {/* Below the row, not in the field, so the button stays level with the input. */}
      {error ? <Notice message={error} /> : null}
      {goalsReached > 0 ? (
        <View accessibilityLiveRegion="polite">
          <Text style={[styles.reached, { color: colors.accent }]}>Goal reached!</Text>
          <Celebration key={goalsReached} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  log: { gap: SPACING.sm },
  row: { flexDirection: "row", alignItems: "flex-end", gap: SPACING.sm },
  field: { flex: 1 },
  reached: { fontSize: 15, fontWeight: "600" },
});
