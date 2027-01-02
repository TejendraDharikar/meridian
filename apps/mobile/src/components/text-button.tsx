import { Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH_SIZE, SPACING, useColors } from "@/lib/theme";

interface TextButtonProps {
  label: string;
  /** Says more to a screen reader, e.g. "Delete Push day". Starts with the visible label. */
  accessibilityLabel?: string;
  onPress: () => void;
  isDisabled?: boolean;
  tone?: "accent" | "danger";
  /** "link" when it opens a web page. */
  role?: "button" | "link";
}

/** A quiet button for the small actions beside an entry. */
export function TextButton({
  label,
  accessibilityLabel = label,
  onPress,
  isDisabled = false,
  tone = "accent",
  role = "button",
}: Readonly<TextButtonProps>) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || isDisabled) && styles.faded]}
    >
      <Text style={[styles.label, { color: tone === "danger" ? colors.danger : colors.accent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH_SIZE,
    minWidth: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.sm,
  },
  faded: { opacity: 0.5 },
  label: { fontSize: 15, fontWeight: "600" },
});
