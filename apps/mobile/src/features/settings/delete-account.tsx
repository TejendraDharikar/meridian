import { useState } from "react";
import { Alert, Text } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { authErrorMessage } from "@/features/auth/auth-errors";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { deleteAccountFormSchema } from "./account-schemas";
import { CurrentPasswordField, WRONG_PASSWORD } from "./password-field";
import { useDeleteAccount } from "./use-account";

const DELETE_FAILED = "Could not delete your account. Please try again.";
const WARNING =
  "Deleting your account removes everything in it, on every device. It cannot be undone. To keep a copy, download your data in Settings on the website first.";
const WHAT_GOES =
  "This deletes every activity, transaction, plan, project, metric and workout, your categories and settings, and your sign-in on every device. Encrypted backups keep a copy for up to 90 days.";

function sayDeleted(): void {
  Alert.alert("Your account has been deleted");
}

/** Says exactly what goes and asks for the password before deleting. */
function DeleteAccountForm({ onCancel }: Readonly<{ onCancel: () => void }>) {
  const colors = useColors();
  const deleteAccount = useDeleteAccount(sayDeleted);
  const [password, setPassword] = useState("");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const isWrongPassword = getBodyFieldErrors(deleteAccount.error).has("password");

  const submit = () => {
    const checked = checkForm(deleteAccountFormSchema, { password });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (checked.ok) deleteAccount.mutate(checked.values);
  };

  return (
    <>
      <Text style={{ color: colors.ink }}>{WHAT_GOES}</Text>
      {deleteAccount.isError && !isWrongPassword ? (
        <Notice message={authErrorMessage(deleteAccount.error, DELETE_FAILED)} />
      ) : null}
      <CurrentPasswordField
        label="Your password"
        value={password}
        onChangeText={setPassword}
        error={formErrors.password ?? (isWrongPassword ? WRONG_PASSWORD : undefined)}
      />
      <TextButton
        label={deleteAccount.isPending ? "Deleting…" : "Delete my account"}
        tone="danger"
        isDisabled={deleteAccount.isPending}
        onPress={submit}
      />
      <Button label="Keep my account" variant="secondary" onPress={onCancel} />
    </>
  );
}

/** The way out for good, closed until it is asked for. */
export function DeleteAccount() {
  const colors = useColors();
  const [isConfirming, setIsConfirming] = useState(false);
  if (isConfirming) {
    return (
      <DeleteAccountForm
        onCancel={() => {
          setIsConfirming(false);
        }}
      />
    );
  }
  return (
    <>
      <Text style={{ color: colors.inkMuted }}>{WARNING}</Text>
      <TextButton
        label="Delete account"
        tone="danger"
        onPress={() => {
          setIsConfirming(true);
        }}
      />
    </>
  );
}
