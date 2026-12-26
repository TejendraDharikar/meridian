import { Pressable, StyleSheet, Text, View } from "react-native";
import { pickDate } from "@/lib/date-picker";
import { type CalendarDate, formatFullDate } from "@/lib/dates";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

interface DateFieldProps {
  label: string;
  value: CalendarDate;
  onChange: (date: CalendarDate) => void;
  error?: string | undefined;
}

/** A labelled date that opens Android's calendar when pressed. */
export function DateField({ label, value, onChange, error }: Readonly<DateFieldProps>) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatFullDate(value)}`}
        accessibilityHint={error ?? "Opens a calendar"}
        onPress={() => {
          pickDate({ value, onPick: onChange });
        }}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        ]}
      >
        <Text style={[styles.value, { color: colors.ink }]}>{formatFullDate(value)}</Text>
      </Pressable>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: SPACING.xs },
  label: { fontSize: 15, fontWeight: "600" },
  input: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: RADIUS,
    paddingHorizontal: SPACING.md,
  },
  value: { fontSize: 16 },
  error: { fontSize: 14 },
});
