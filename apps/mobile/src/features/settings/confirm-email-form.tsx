import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { authErrorMessage, isEmailTaken } from "@/features/auth/auth-errors";
import { ResendCodeButton } from "@/features/auth/components/resend-code-button";
import { CODE_LENGTH, codeFormSchema } from "@/features/auth/schemas";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import type { EmailChange } from "./email-form";
import { EMAIL_TAKEN } from "./request-email-form";
import type { SettingFormProps } from "./setting-row";
import { useConfirmEmailChange, useRequestEmailChange } from "./use-account";

const WRONG_CODE = "That code is incorrect or has expired. Ask for a new one.";
const CHECK_FAILED = "Could not check the code. Please try again.";
const RESEND_FAILED = "Could not send a new code. Please try again.";

/** Email change step 2: the code sent to the new address. */
export function ConfirmEmailForm({
  change,
  onDone,
  onCancel,
}: Readonly<SettingFormProps & { change: EmailChange }>) {
  const colors = useColors();
  const confirmChange = useConfirmEmailChange();
  const resend = useRequestEmailChange();
  const [code, setCode] = useState("");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const isWrongCode = getBodyFieldErrors(confirmChange.error).has("code");
  const checkFailure = isEmailTaken(confirmChange.error)
    ? EMAIL_TAKEN
    : authErrorMessage(confirmChange.error, CHECK_FAILED);

  const submit = () => {
    const checked = checkForm(codeFormSchema, { code });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    confirmChange.mutate(
      { newEmail: change.newEmail, code: checked.values.code },
      {
        onSuccess: ({ email }) => {
          onDone(`Email changed to ${email}.`);
        },
      },
    );
  };

  return (
    <>
      <Text style={{ color: colors.ink }}>
        {`We sent a ${String(CODE_LENGTH)}-digit code to ${change.newEmail}. It expires in 10 minutes.`}
      </Text>
      {confirmChange.isError && !isWrongCode ? <Notice message={checkFailure} /> : null}
      <TextField
        label="Code"
        value={code}
        onChangeText={setCode}
        error={formErrors.code ?? (isWrongCode ? WRONG_CODE : undefined)}
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        onSubmitEditing={submit}
      />
      <Button
        label="Confirm email"
        pendingLabel="Checking…"
        isPending={confirmChange.isPending}
        onPress={submit}
      />
      {resend.isError ? <Notice message={authErrorMessage(resend.error, RESEND_FAILED)} /> : null}
      <ResendCodeButton
        onResend={() => {
          resend.mutate(change);
        }}
        isPending={resend.isPending}
        wasResent={resend.isSuccess}
        resentMessage="A new code is on its way."
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </>
  );
}
