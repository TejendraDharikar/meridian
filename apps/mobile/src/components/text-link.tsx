import { Link, type Href } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH_SIZE, useColors } from "@/lib/theme";

/**
 * An underlined link to another screen, tall enough to tap comfortably. The height is on the box
 * around the text: Android draws the underline above the words when the text itself is made taller.
 */
export function TextLink({ href, label }: Readonly<{ href: Href; label: string }>) {
  const colors = useColors();
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={styles.link}>
        <Text style={[styles.label, { color: colors.accent }]}>{label}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: MIN_TOUCH_SIZE, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 15, fontWeight: "600", textDecorationLine: "underline" },
});
