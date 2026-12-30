import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Heading } from "@/components/heading";
import { LogoutButton } from "@/features/auth/logout-button";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";

const SCREENS = [
  { path: "/more/insights", name: "Insights", about: "Your week, month or year in charts" },
  { path: "/more/plans", name: "Plans", about: "Goals with a start and an end" },
  { path: "/more/projects", name: "Projects", about: "Pending, ongoing and done" },
  { path: "/more/reminders", name: "Reminders", about: "Nudges from this phone" },
  { path: "/more/settings", name: "Settings", about: "Your account, currency and categories" },
] as const;

/** The screens that are opened less often than the ones with their own tab, and Log out. */
export function MoreScreen() {
  const colors = useColors();
  const router = useRouter();
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Heading size="screen">More</Heading>
        {SCREENS.map(({ path, name, about }) => (
          <Pressable
            key={path}
            accessibilityRole="link"
            accessibilityLabel={`${name}. ${about}`}
            onPress={() => {
              router.push(path);
            }}
            style={({ pressed }) => [
              styles.link,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.text}>
              <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
              <Text style={{ color: colors.inkMuted }}>{about}</Text>
            </View>
            <Text style={[styles.arrow, { color: colors.accent }]}>›</Text>
          </Pressable>
        ))}
        <LogoutButton />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
  link: {
    minHeight: MIN_TOUCH_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1 },
  name: { fontSize: 17, fontWeight: "700" },
  arrow: { fontSize: 28 },
});
