import { Link, type Href } from "expo-router";
import { StyleSheet } from "react-native";
import { MIN_TOUCH_SIZE, useColors } from "@/lib/theme";

/** An underlined link to another screen, tall enough to tap comfortably. */
export function TextLink({ href, label }: Readonly<{ href: Href; label: string }>) {
  const colors = useColors();
  return (
    <Link href={href} accessibilityRole="link" style={[styles.link, { color: colors.accent }]}>
      {label}
    </Link>
  );
}

const styles = StyleSheet.create({
  link: {
    fontSize: 15,
    fontWeight: "600",
    textDecorationLine: "underline",
    minHeight: MIN_TOUCH_SIZE,
    textAlignVertical: "center",
    textAlign: "center",
  },
});
