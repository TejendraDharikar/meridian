import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { RADIUS, SPACING, useColors } from "@/lib/theme";

/** A bordered box that groups what belongs together. */
export function Card({
  children,
  isHighlighted = false,
}: Readonly<{ children: ReactNode; isHighlighted?: boolean }>) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isHighlighted ? colors.accent : colors.border,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS, borderWidth: 1 },
});
