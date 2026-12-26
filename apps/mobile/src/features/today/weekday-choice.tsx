import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import { ALL_WEEKDAYS } from "./routine-form-schema";
import { shortWeekday } from "./routine-labels";

interface WeekdayChoiceProps {
  value: readonly number[];
  onChange: (weekdays: number[]) => void;
  error?: string | undefined;
}

/** Any number of days of the week, as buttons that each switch on and off. */
export function WeekdayChoice({ value, onChange, error }: Readonly<WeekdayChoiceProps>) {
  const colors = useColors();
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: colors.ink }]}>Days</Text>
      <View style={styles.days}>
        {ALL_WEEKDAYS.map((day) => {
          const isChosen = value.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isChosen }}
              accessibilityLabel={shortWeekday(day)}
              onPress={() => {
                onChange(isChosen ? value.filter((other) => other !== day) : [...value, day]);
              }}
              style={[
                styles.day,
                {
                  borderColor: isChosen ? colors.accent : colors.border,
                  backgroundColor: isChosen ? colors.accent : colors.surface,
                },
              ]}
            >
              <Text style={{ color: isChosen ? colors.onAccent : colors.ink }}>
                {shortWeekday(day)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  label: { fontSize: 15, fontWeight: "600" },
  days: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  day: {
    minHeight: MIN_TOUCH_SIZE,
    minWidth: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  error: { fontSize: 14 },
});
