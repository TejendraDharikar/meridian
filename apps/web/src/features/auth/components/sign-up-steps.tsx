"use client";

import { useRouter } from "next/navigation";
import {
  useCompleteRegistration,
  useResendVerificationCode,
  useVerifyEmail,
} from "../api/use-auth-mutations";
import { HOME_PATH, REGISTER_PASSWORD_PATH, REGISTER_PATH } from "../routes";
import { CodeStepForm } from "./code-step-form";
import { PasswordStepForm } from "./password-step-form";

/** Sign-up step 2. */
export function SignUpCodeForm({ email }: Readonly<{ email: string }>) {
  const router = useRouter();
  const verify = useVerifyEmail();
  const resend = useResendVerificationCode();

  return (
    <CodeStepForm
      email={email}
      changeEmailPath={REGISTER_PATH}
      onVerify={(values) => {
        verify.mutate(
          { body: values },
          {
            onSuccess: () => {
              router.push(REGISTER_PASSWORD_PATH);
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

/** Sign-up step 3. */
export function SignUpPasswordForm() {
  const router = useRouter();
  const complete = useCompleteRegistration();

  return (
    <PasswordStepForm
      label="Password"
      hint="At least 12 characters. A short phrase is easiest to remember."
      submitLabel="Create account"
      onSubmit={(values) => {
        complete.mutate(
          { body: values },
          {
            onSuccess: () => {
              router.replace(HOME_PATH);
            },
          },
        );
      }}
      isPending={complete.isPending}
      error={complete.error}
      restartPath={REGISTER_PATH}
    />
  );
}
