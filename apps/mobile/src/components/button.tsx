import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Shows a spinner and this label, and ignores presses, while the action runs. */
  isPending?: boolean;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
}

export function Button({
  label,
  onPress,
  isPending = false,
  pendingLabel,
  variant = "primary",
}: Readonly<ButtonProps>) {
  const colors = useColors();
  const isPrimary = variant === "primary";
  const textColor = isPrimary ? colors.onAccent : colors.accent;
  const shownLabel = isPending && pendingLabel ? pendingLabel : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shownLabel}
      accessibilityState={{ busy: isPending, disabled: isPending }}
      disabled={isPending}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary
          ? { backgroundColor: colors.accent }
          : { borderColor: colors.accent, borderWidth: 1 },
        pressed && styles.pressed,
      ]}
    >
      {isPending ? <ActivityIndicator color={textColor} /> : null}
      <Text style={[styles.label, { color: textColor }]}>{shownLabel}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH_SIZE,
    borderRadius: RADIUS,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
  },
  pressed: { opacity: 0.8 },
  label: { fontSize: 16, fontWeight: "600" },
});
