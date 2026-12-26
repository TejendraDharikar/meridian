import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import type { ExerciseKind } from "./types";
import { parseSetFields, type SetFields, setFieldLabels } from "./units";
import { type DraftSet, filledFields } from "./workout-draft";

interface SetRowProps {
  exerciseName: string;
  kind: ExerciseKind;
  /** 1 for the first set. */
  number: number;
  set: DraftSet;
  /** Shown in blank fields, and used when a blank set is ticked. */
  suggestion: SetFields | undefined;
  /** The record this set beats, in words. */
  record: string | null;
  onChange: (changes: Partial<SetFields>) => void;
  /** Ticks with the final values of both fields, or unticks with null. */
  onTick: (fields: SetFields | null) => void;
  onRemove: () => void;
}

/** One set: two number fields and a tick. A blank set can be ticked to repeat the suggestion. */
export function SetRow(props: Readonly<SetRowProps>) {
  const { exerciseName, kind, number, set, suggestion, record, onChange, onTick, onRemove } = props;
  const colors = useColors();
  const [hasFailedTick, setHasFailedTick] = useState(false);
  const labels = setFieldLabels(kind);
  const name = `${exerciseName} set ${String(number)}`;
  // A ticked set is saved as typed; only an unticked one can still take the suggestion.
  const isInvalid = set.isDone
    ? !parseSetFields(set, kind)
    : hasFailedTick && !parseSetFields(filledFields(set, suggestion), kind);

  const toggle = () => {
    if (set.isDone) {
      onTick(null);
      return;
    }
    const fields = filledFields(set, suggestion);
    const isValid = parseSetFields(fields, kind) !== null;
    setHasFailedTick(!isValid);
    if (isValid) onTick(fields);
  };

  const field = (key: keyof SetFields) => (
    <TextInput
      accessibilityLabel={`${name} ${labels[key]}`}
      keyboardType={key === "amount" && kind !== "CARDIO" ? "number-pad" : "decimal-pad"}
      selectTextOnFocus
      placeholder={suggestion?.[key] ?? ""}
      placeholderTextColor={colors.inkMuted}
      value={set[key]}
      onChangeText={(text) => {
        onChange({ [key]: text });
      }}
      style={[
        styles.input,
        {
          color: colors.ink,
          backgroundColor: colors.background,
          borderColor: isInvalid ? colors.danger : colors.border,
        },
      ]}
    />
  );

  return (
    <View style={styles.set}>
      <View style={styles.row}>
        <Text style={[styles.number, { color: colors.inkMuted }]}>{number}</Text>
        {field("amount")}
        {field("load")}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: set.isDone }}
          accessibilityLabel={`${name} done`}
          onPress={toggle}
          style={({ pressed }) => [
            styles.tick,
            {
              backgroundColor: set.isDone ? colors.accent : colors.surface,
              borderColor: set.isDone ? colors.accent : colors.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.mark, { color: set.isDone ? colors.onAccent : colors.inkMuted }]}>
            ✓
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${name}`}
          onPress={onRemove}
          style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
        >
          <Text style={[styles.mark, { color: colors.inkMuted }]}>×</Text>
        </Pressable>
      </View>
      {isInvalid ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {kind === "STRENGTH" ? "Enter reps and weight" : `Enter ${labels.amount.toLowerCase()}`}
        </Text>
      ) : null}
      {set.isDone && record ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.record, { backgroundColor: colors.highlight, color: colors.onHighlight }]}
        >
          New record: {record}
        </Text>
      ) : null}
    </View>
  );
}

const NUMBER_WIDTH = 20;

const styles = StyleSheet.create({
  set: { gap: SPACING.xs },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  number: { width: NUMBER_WIDTH, textAlign: "center" },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderRadius: RADIUS,
    paddingHorizontal: SPACING.xs,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
  },
  tick: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderRadius: RADIUS,
    alignItems: "center",
    justifyContent: "center",
  },
  remove: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { fontSize: 20, fontWeight: "700" },
  pressed: { opacity: 0.6 },
  record: {
    alignSelf: "flex-start",
    marginLeft: NUMBER_WIDTH + SPACING.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS,
    overflow: "hidden",
    fontWeight: "700",
  },
});
