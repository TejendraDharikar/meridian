import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

export interface Choice<Value extends string> {
  value: Value;
  label: string;
}

interface ChoiceGroupProps<Value extends string> {
  label: string;
  choices: readonly Choice<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  error?: string | undefined;
}

/** One choice from a few, as buttons in a row; screen readers hear radio buttons. */
export function ChoiceGroup<Value extends string>({
  label,
  choices,
  value,
  onChange,
  error,
}: Readonly<ChoiceGroupProps<Value>>) {
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <View style={styles.choices}>
        {choices.map((choice) => {
          const isChosen = choice.value === value;
          return (
            <Pressable
              key={choice.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
              accessibilityLabel={choice.label}
              onPress={() => {
                onChange(choice.value);
              }}
              style={[
                styles.choice,
                {
                  borderColor: isChosen ? colors.accent : colors.border,
                  backgroundColor: isChosen ? colors.accent : colors.surface,
                },
              ]}
            >
              <Text style={{ color: isChosen ? colors.onAccent : colors.ink }}>{choice.label}</Text>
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
  choices: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  choice: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  error: { fontSize: 14 },
});
