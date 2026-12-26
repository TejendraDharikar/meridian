import { StyleSheet, Text } from "react-native";
import { useColors } from "@/lib/theme";

const FONT_SIZES = { screen: 28, section: 20, card: 17 } as const;

/** A heading, which screen readers can jump between. */
export function Heading({
  children,
  size = "section",
}: Readonly<{ children: string; size?: keyof typeof FONT_SIZES }>) {
  const colors = useColors();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.heading, { color: colors.ink, fontSize: FONT_SIZES[size] }]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ heading: { fontWeight: "700" } });
