import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { authErrorMessage } from "@/features/auth/auth-errors";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors } from "@/lib/problem";
import { changePasswordFormSchema } from "./account-schemas";
import { CurrentPasswordField, WRONG_PASSWORD } from "./password-field";
import type { SettingFormProps } from "./setting-row";
import { useChangePassword } from "./use-account";

const CHANGE_FAILED = "Could not change your password. Please try again.";

/** The current password, then a new one. Other devices are logged out; this phone stays in. */
export function PasswordForm({ onDone, onCancel }: Readonly<SettingFormProps>) {
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = getBodyFieldErrors(changePassword.error);

  const submit = () => {
    const checked = checkForm(changePasswordFormSchema, { currentPassword, newPassword });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    changePassword.mutate(checked.values, {
      onSuccess: () => {
        onDone("Password changed. Other devices were logged out.");
      },
    });
  };

  return (
    <>
      {changePassword.isError && serverErrors.size === 0 ? (
        <Notice message={authErrorMessage(changePassword.error, CHANGE_FAILED)} />
      ) : null}
      <CurrentPasswordField
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        error={
          formErrors.currentPassword ??
          (serverErrors.has("currentPassword") ? WRONG_PASSWORD : undefined)
        }
      />
      <TextField
        label="New password"
        value={newPassword}
        onChangeText={setNewPassword}
        placeholder="At least 12 characters"
        error={formErrors.newPassword ?? serverErrors.get("newPassword")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <Button
        label="Save password"
        pendingLabel="Saving…"
        isPending={changePassword.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </>
  );
}
