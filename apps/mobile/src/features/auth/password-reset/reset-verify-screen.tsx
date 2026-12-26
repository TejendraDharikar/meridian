import { useLocalSearchParams, useRouter } from "expo-router";
import { CodeStep } from "../components/code-step";
import { useFlowTicket } from "../flow-ticket";
import { AUTH_ROUTES } from "../routes";
import { useRequestPasswordReset, useVerifyResetCode } from "../use-auth";

/** Reset step 2: the code from the email. A new code is simply a new reset request. */
export function ResetVerifyScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { setTicket } = useFlowTicket();
  const verify = useVerifyResetCode();
  const resend = useRequestPasswordReset();

  return (
    <CodeStep
      title="Check your email"
      email={email}
      restartHref={AUTH_ROUTES.forgotPassword}
      onVerify={(code) => {
        if (!email) return;
        verify.mutate(
          { email, code },
          {
            onSuccess: (ticket) => {
              setTicket(ticket);
              router.push(AUTH_ROUTES.forgotPasswordNew);
            },
          },
        );
      }}
      isVerifying={verify.isPending}
      verifyError={verify.error}
      onResend={() => {
        if (email) resend.mutate({ email });
      }}
      isResending={resend.isPending}
      wasResent={resend.isSuccess}
    />
  );
}
