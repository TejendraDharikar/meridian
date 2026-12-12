import { PasswordStep } from "../components/password-step";
import { useFlowTicket } from "../flow-ticket";
import { AUTH_ROUTES } from "../routes";
import { useConfirmPasswordReset } from "../use-auth";

/** Reset step 3: the new password. Saving it signs in here and out everywhere else. */
export function ResetPasswordScreen() {
  const { ticket } = useFlowTicket();
  const confirm = useConfirmPasswordReset();

  return (
    <PasswordStep
      title="Choose a new password"
      hint="At least 12 characters. This logs you out on every other device."
      submitLabel="Set new password"
      failedMessage="Could not save your password. Please try again."
      hasTicket={ticket !== undefined}
      restartHref={AUTH_ROUTES.forgotPassword}
      onSubmit={(password) => {
        if (ticket) confirm.mutate({ password, ticket });
      }}
      isPending={confirm.isPending}
      error={confirm.error}
    />
  );
}
