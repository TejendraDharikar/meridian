import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoutButton } from "@/features/auth/logout-button";
import { SPACING, useColors } from "@/lib/theme";

/** This month's money. Log out lives here until there is a settings screen. */
export function MoneyScreen() {
  const colors = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          Money
        </Text>
        <View style={styles.footer}>
          <LogoutButton />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.sm },
  title: { fontSize: 28, fontWeight: "700" },
  footer: { marginTop: SPACING.lg },
});
