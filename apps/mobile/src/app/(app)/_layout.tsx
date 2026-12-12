import { Tabs } from "expo-router/tabs";
import { StyleSheet } from "react-native";
import { useColors } from "@/lib/theme";

/** The signed-in screens, one tab each. Text-only tabs: two labels need no icon set. */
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
      <Tabs.Screen name="money" options={{ title: "Money" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  noIcon: { display: "none" },
  label: { fontSize: 15, fontWeight: "600" },
});
