import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

interface PickerFieldProps {
  label: string;
  /** The chosen value as people read it. */
  text: string;
  /** What pressing it does, for screen readers. */
  hint: string;
  onPress: () => void;
  error?: string | undefined;
}

/** A labelled value that is chosen in one of Android's own pickers instead of typed. */
export function PickerField({ label, text, hint, onPress, error }: Readonly<PickerFieldProps>) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${text}`}
        accessibilityHint={error ?? hint}
        onPress={onPress}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        ]}
      >
        <Text style={[styles.value, { color: colors.ink }]}>{text}</Text>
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
