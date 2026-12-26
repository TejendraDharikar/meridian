import { Tabs } from "expo-router/tabs";
import { type ColorValue, StyleSheet, Text } from "react-native";
import { ReminderSync } from "@/features/reminders/reminder-sync";
import { useColors } from "@/lib/theme";

/** The most a tab's label grows with the phone's text size; beyond it five labels are cut off. */
const MAX_LABEL_SCALE = 1.3;

function TabLabel({ children, color }: Readonly<{ children: string; color: ColorValue }>) {
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={MAX_LABEL_SCALE}
      style={[styles.label, { color }]}
    >
      {children}
    </Text>
  );
}

/** The signed-in screens, one tab each, and the reminders that follow them. Text-only tabs: five short labels need no icon set. */
export default function SignedInLayout() {
  const colors = useColors();
  return (
    <>
      <ReminderSync />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarIconStyle: styles.noIcon,
          tabBarLabel: TabLabel,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.inkMuted,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Today" }} />
        <Tabs.Screen name="gym" options={{ title: "Gym" }} />
        <Tabs.Screen name="money" options={{ title: "Money" }} />
        <Tabs.Screen name="metrics" options={{ title: "Metrics" }} />
        <Tabs.Screen name="more" options={{ title: "More" }} />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  noIcon: { display: "none" },
  label: { fontSize: 15, fontWeight: "600" },
});
