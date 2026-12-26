import { StyleSheet, Text } from "react-native";
import { SPACING, useColors } from "@/lib/theme";

/** An error or warning that screen readers announce as soon as it appears. */
export function Notice({
  message,
  tone = "error",
}: Readonly<{ message: string; tone?: "error" | "warning" }>) {
  const colors = useColors();
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { color: tone === "error" ? colors.danger : colors.warning }]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: { fontSize: 15, paddingVertical: SPACING.xs },
});
