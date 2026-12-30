import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { authErrorMessage, isEmailTaken } from "@/features/auth/auth-errors";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors } from "@/lib/problem";
import { changeEmailFormSchema } from "./account-schemas";
import type { EmailChange } from "./email-form";
import { CurrentPasswordField, WRONG_PASSWORD } from "./password-field";
import { useRequestEmailChange } from "./use-account";

export const EMAIL_TAKEN = "Another account already uses this email.";
const SAME_EMAIL = "That is already your email.";
const SEND_FAILED = "Could not send a code. Please try again.";

/** Server errors by field, in words that fit this form. */
function serverFieldErrors(error: unknown): FieldErrors {
  if (isEmailTaken(error)) return { newEmail: EMAIL_TAKEN };
  const fields = getBodyFieldErrors(error);
  return {
    ...(fields.has("newEmail") ? { newEmail: SAME_EMAIL } : {}),
    ...(fields.has("currentPassword") ? { currentPassword: WRONG_PASSWORD } : {}),
  };
}

interface RequestEmailFormProps {
  onSent: (change: EmailChange) => void;
  onCancel: () => void;
}

/** Email change step 1: where to send the code, and the password. */
export function RequestEmailForm({ onSent, onCancel }: Readonly<RequestEmailFormProps>) {
  const requestChange = useRequestEmailChange();
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = serverFieldErrors(requestChange.error);

  const submit = () => {
    const checked = checkForm(changeEmailFormSchema, { newEmail, currentPassword });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    requestChange.mutate(checked.values, {
      onSuccess: ({ email }) => {
        onSent({ newEmail: email, currentPassword: checked.values.currentPassword });
      },
    });
  };

  return (
    <>
      {requestChange.isError && Object.keys(serverErrors).length === 0 ? (
        <Notice message={authErrorMessage(requestChange.error, SEND_FAILED)} />
      ) : null}
      <TextField
        label="New email"
        value={newEmail}
        onChangeText={setNewEmail}
        error={formErrors.newEmail ?? serverErrors.newEmail}
        autoComplete="email"
        autoCapitalize="none"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <CurrentPasswordField
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        error={formErrors.currentPassword ?? serverErrors.currentPassword}
        onSubmitEditing={submit}
      />
      <Button
        label="Send code"
        pendingLabel="Sending…"
        isPending={requestChange.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </>
  );
}
