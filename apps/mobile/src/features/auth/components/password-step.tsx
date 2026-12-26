import { checkForm, type FieldErrors } from "@/lib/forms";
import type { Href } from "expo-router";
import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextLink } from "@/components/text-link";
import { TextField } from "@/components/text-field";
import { getBodyFieldErrors } from "@/lib/problem";
import { authErrorMessage, isTicketExpired } from "../auth-errors";
import { newPasswordFormSchema } from "../schemas";
import { AuthScreen } from "./auth-screen";

interface PasswordStepProps {
  title: string;
  /** Shown above the field: the rules, and what else the change does. */
  hint: string;
  submitLabel: string;
  failedMessage: string;
  /** The ticket from the code step; missing when the app was closed in between. */
  hasTicket: boolean;
  /** Step 1 of this flow, to get a new code when the ticket is gone. */
  restartHref: Href;
  onSubmit: (password: string) => void;
  isPending: boolean;
  error: unknown;
}

const EXPIRED = "This step has expired. Start again to get a new code.";

/** Step 3 of sign-up and of password reset: choose a password, which also signs in. */
export function PasswordStep(props: Readonly<PasswordStepProps>) {
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  if (!props.hasTicket || isTicketExpired(props.error)) {
    return (
      <AuthScreen title={props.title} step={3}>
        <Notice message={EXPIRED} />
        <TextLink href={props.restartHref} label="Start again" />
      </AuthScreen>
    );
  }

  const serverFieldError = getBodyFieldErrors(props.error).get("password");
  const hasOtherError = props.error !== null && serverFieldError === undefined;

  const submit = () => {
    const checked = checkForm(newPasswordFormSchema, { password });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (checked.ok) props.onSubmit(checked.values.password);
  };

  return (
    <AuthScreen title={props.title} step={3} intro={props.hint}>
      {hasOtherError ? (
        <Notice message={authErrorMessage(props.error, props.failedMessage)} />
      ) : null}
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password ?? serverFieldError}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <Button
        label={props.submitLabel}
        pendingLabel="Saving…"
        isPending={props.isPending}
        onPress={submit}
      />
    </AuthScreen>
  );
}
