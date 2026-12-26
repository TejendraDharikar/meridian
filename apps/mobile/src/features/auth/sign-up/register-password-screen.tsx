import { PasswordStep } from "../components/password-step";
import { useFlowTicket } from "../flow-ticket";
import { AUTH_ROUTES } from "../routes";
import { useCompleteRegistration } from "../use-auth";

/** Sign-up step 3: the password. Saving it signs in, and the app moves to Today on its own. */
export function RegisterPasswordScreen() {
  const { ticket } = useFlowTicket();
  const complete = useCompleteRegistration();

  return (
    <PasswordStep
      title="Choose a password"
      hint="At least 12 characters. A short phrase is easiest to remember."
      submitLabel="Create account"
      failedMessage="Could not save your password. Please try again."
      hasTicket={ticket !== undefined}
      restartHref={AUTH_ROUTES.register}
      onSubmit={(password) => {
        if (ticket) complete.mutate({ password, ticket });
      }}
      isPending={complete.isPending}
      error={complete.error}
    />
  );
}
