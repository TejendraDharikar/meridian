import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

interface ButtonProps {
  label: string;
  /** Says more to a screen reader, e.g. "Log Sleep". Starts with the visible label. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** Shows a spinner and this label, and ignores presses, while the action runs. */
  isPending?: boolean;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
  isDisabled?: boolean;
}

export function Button({
  label,
  accessibilityLabel,
  onPress,
  isPending = false,
  pendingLabel,
  variant = "primary",
  isDisabled = false,
}: Readonly<ButtonProps>) {
  const colors = useColors();
  const isPrimary = variant === "primary";
  const textColor = isPrimary ? colors.onAccent : colors.accent;
  const shownLabel = isPending && pendingLabel ? pendingLabel : label;
  const isInactive = isPending || isDisabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? shownLabel}
      accessibilityState={{ busy: isPending, disabled: isInactive }}
      disabled={isInactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary
          ? { backgroundColor: colors.accent }
          : { borderColor: colors.accent, borderWidth: 1 },
        pressed && styles.pressed,
        isDisabled && styles.disabled,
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
  disabled: { opacity: 0.6 },
  label: { fontSize: 16, fontWeight: "600" },
});
