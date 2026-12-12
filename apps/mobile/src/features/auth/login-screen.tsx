import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { AuthAttempts } from "@/lib/auth-attempts";
import { getProblemMessage, isTooManyRequests } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { checkLoginForm, type LoginFieldErrors } from "./login-schema";
import { MissingSessionError, useLogin } from "./use-auth";

const LOGIN_FAILED = "Could not log in. Please try again.";
const TOO_MANY_ATTEMPTS = "Too many attempts. Please wait a few minutes and try again.";
const UNREACHABLE = "Could not reach Meridian. Check your connection and try again.";
// Warn only near the end, as the website does, so the note does not nag on every sign-in.
const WARN_AT_OR_BELOW = 3;
const SECONDS_PER_MINUTE = 60;

function plural(count: number, word: string): string {
  return `${String(count)} ${word}${count === 1 ? "" : "s"}`;
}

/** "3 attempts left. The count resets in 9 minutes.", or nothing while plenty are left. */
export function attemptsLeftMessage(attempts: AuthAttempts | undefined): string | undefined {
  if (!attempts || attempts.remaining <= 0 || attempts.remaining > WARN_AT_OR_BELOW) return;
  const minutes = Math.max(1, Math.ceil(attempts.resetSeconds / SECONDS_PER_MINUTE));
  return `${plural(attempts.remaining, "attempt")} left. The count resets in ${plural(minutes, "minute")}.`;
}

/** The message for a failed login. fetch rejects with a TypeError when the server is unreachable. */
function loginErrorMessage(error: unknown): string {
  if (isTooManyRequests(error)) return getProblemMessage(error, TOO_MANY_ATTEMPTS);
  if (error instanceof TypeError) return UNREACHABLE;
  if (error instanceof MissingSessionError) return LOGIN_FAILED;
  return getProblemMessage(error, LOGIN_FAILED);
}

export function LoginScreen() {
  const colors = useColors();
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const attemptsLeft = attemptsLeftMessage(login.attempts);

  const submit = () => {
    const checked = checkLoginForm({ email, password });
    if (!checked.ok) {
      setFieldErrors(checked.errors);
      return;
    }
    setFieldErrors({});
    login.mutate(checked.values);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="height" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            Log in to Meridian
          </Text>
          <View style={styles.form}>
            {login.isError ? (
              <Notice
                tone={isTooManyRequests(login.error) ? "warning" : "error"}
                message={loginErrorMessage(login.error)}
              />
            ) : null}
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              error={fieldErrors.email}
              autoComplete="email"
              autoCapitalize="none"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              error={fieldErrors.password}
              autoComplete="current-password"
              secureTextEntry
              textContentType="password"
              onSubmitEditing={submit}
            />
            {attemptsLeft ? <Notice tone="warning" message={attemptsLeft} /> : null}
            <Button
              label="Log in"
              pendingLabel="Logging in…"
              isPending={login.isPending}
              onPress={submit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", padding: SPACING.lg, gap: SPACING.lg },
  title: { fontSize: 26, fontWeight: "700" },
  form: { gap: SPACING.md },
});
