import { Tabs } from "expo-router/tabs";
import { StyleSheet } from "react-native";
import { useColors } from "@/lib/theme";

/** The signed-in screens, one tab each. Text-only tabs: four short labels need no icon set. */
export default function SignedInLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIconStyle: styles.noIcon,
        tabBarLabelStyle: styles.label,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="gym" options={{ title: "Gym" }} />
      <Tabs.Screen name="money" options={{ title: "Money" }} />
      <Tabs.Screen name="insights" options={{ title: "Insights" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  noIcon: { display: "none" },
  label: { fontSize: 15, fontWeight: "600" },
});
