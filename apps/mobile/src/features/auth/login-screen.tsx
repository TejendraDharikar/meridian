import { checkForm, type FieldErrors } from "@/lib/forms";
import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextLink } from "@/components/text-link";
import { TextField } from "@/components/text-field";
import type { AuthAttempts } from "@/lib/auth-attempts";
import { isTooManyRequests } from "@/lib/problem";
import { authErrorMessage } from "./auth-errors";
import { AuthScreen } from "./components/auth-screen";
import { AUTH_ROUTES } from "./routes";
import { loginFormSchema } from "./schemas";
import { useLogin } from "./use-auth";

const LOGIN_FAILED = "Could not log in. Please try again.";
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

export function LoginScreen() {
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const attemptsLeft = attemptsLeftMessage(login.attempts);

  const submit = () => {
    const checked = checkForm(loginFormSchema, { email, password });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (checked.ok) login.mutate(checked.values);
  };

  return (
    <AuthScreen title="Log in to Meridian">
      {login.isError ? (
        <Notice
          tone={isTooManyRequests(login.error) ? "warning" : "error"}
          message={authErrorMessage(login.error, LOGIN_FAILED)}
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
      <TextLink href={AUTH_ROUTES.forgotPassword} label="Forgot password?" />
      <TextLink href={AUTH_ROUTES.register} label="Create an account" />
    </AuthScreen>
  );
}
