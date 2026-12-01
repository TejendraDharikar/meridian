"use client";

import { useRouter } from "next/navigation";
import {
  useConfirmPasswordReset,
  useRequestPasswordReset,
  useVerifyPasswordResetCode,
} from "../api/use-auth-mutations";
import { FORGOT_PASSWORD_NEW_PATH, FORGOT_PASSWORD_PATH, HOME_PATH } from "../routes";
import { CodeStepForm } from "./code-step-form";
import { PasswordStepForm } from "./password-step-form";

/** Reset step 2. */
export function ResetCodeForm({ email }: Readonly<{ email: string }>) {
  const router = useRouter();
  const verify = useVerifyPasswordResetCode();
  const resend = useRequestPasswordReset();

  return (
    <CodeStepForm
      email={email}
      changeEmailPath={FORGOT_PASSWORD_PATH}
      onVerify={(values) => {
        verify.mutate(
          { body: values },
          {
            onSuccess: () => {
              router.push(FORGOT_PASSWORD_NEW_PATH);
            },
          },
        );
      }}
      isVerifying={verify.isPending}
      verifyError={verify.error}
      onResend={(address) => {
        resend.mutate({ body: { email: address } });
      }}
      isResending={resend.isPending}
      wasResent={resend.isSuccess}
    />
  );
}

/** Reset step 3. */
export function ResetNewPasswordForm() {
  const router = useRouter();
  const confirm = useConfirmPasswordReset();

  return (
    <PasswordStepForm
      label="New password"
      hint="At least 12 characters. This logs you out on every other device."
      submitLabel="Set new password"
      onSubmit={(values) => {
        confirm.mutate(
          { body: values },
          {
            onSuccess: () => {
              router.replace(HOME_PATH);
            },
          },
        );
      }}
      isPending={confirm.isPending}
      error={confirm.error}
      restartPath={FORGOT_PASSWORD_PATH}
    />
  );
}
