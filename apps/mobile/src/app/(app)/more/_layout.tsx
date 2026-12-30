import { Stack } from "expo-router";
import { useColors } from "@/lib/theme";

/** Puts More under a screen that is opened straight from another tab, so going back leads there. */
export const unstable_settings = { anchor: "index" };

/** More, and the screens opened from it, each with a header that leads back. */
export default function MoreLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.accent,
        headerTitleStyle: { color: colors.ink },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "More", headerShown: false }} />
      <Stack.Screen name="insights" options={{ title: "Insights" }} />
      <Stack.Screen name="plans" options={{ title: "Plans" }} />
      <Stack.Screen name="projects" options={{ title: "Projects" }} />
      <Stack.Screen name="reminders" options={{ title: "Reminders" }} />
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
    </Stack>
  );
}
