import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SPACING, useColors } from "@/lib/theme";

const TOTAL_STEPS = 3;

interface AuthScreenProps {
  title: string;
  /** Which of the three sign-up or reset steps this is; left out on login. */
  step?: number;
  intro?: string;
  children: ReactNode;
}

/** The frame every signed-out screen shares: a title, an optional step count and the form. */
export function AuthScreen({ title, step, intro, children }: Readonly<AuthScreenProps>) {
  const colors = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="height" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            {step ? (
              <Text style={{ color: colors.inkMuted }}>
                Step {step} of {TOTAL_STEPS}
              </Text>
            ) : null}
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              {title}
            </Text>
            {intro ? <Text style={[styles.intro, { color: colors.ink }]}>{intro}</Text> : null}
          </View>
          <View style={styles.form}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: SPACING.lg, gap: SPACING.lg },
  heading: { gap: SPACING.xs },
  title: { fontSize: 26, fontWeight: "700" },
  intro: { fontSize: 16 },
  form: { gap: SPACING.md },
});
