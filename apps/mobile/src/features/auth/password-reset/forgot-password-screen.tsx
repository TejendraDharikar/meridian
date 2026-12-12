import { checkForm, type FieldErrors } from "@/lib/forms";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextLink } from "@/components/text-link";
import { TextField } from "@/components/text-field";
import { authErrorMessage, isUnknownEmail } from "../auth-errors";
import { AuthScreen } from "../components/auth-screen";
import { AUTH_ROUTES } from "../routes";
import { emailFormSchema } from "../schemas";
import { useRequestPasswordReset } from "../use-auth";

const SEND_FAILED = "Could not send a code. Please try again.";

/** Reset step 1: the email to send a code to. */
export function ForgotPasswordScreen() {
  const router = useRouter();
  const request = useRequestPasswordReset();
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // The email as sent, so the message names it even after the field changes.
  const [sentEmail, setSentEmail] = useState("");
  const unknownEmail = isUnknownEmail(request.error);

  const submit = () => {
    const checked = checkForm(emailFormSchema, { email });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    setSentEmail(checked.values.email);
    request.mutate(checked.values, {
      onSuccess: (pending) => {
        router.push({
          pathname: AUTH_ROUTES.forgotPasswordVerify,
          params: { email: pending.email },
        });
      },
    });
  };

  return (
    <AuthScreen
      title="Reset your password"
      step={1}
      intro="Enter your email and we will send you a code to choose a new password."
    >
      {unknownEmail ? (
        <>
          <Notice
            message={`We couldn't find an account for ${sentEmail}. Try another email, or sign up.`}
          />
          <TextLink href={AUTH_ROUTES.register} label="Sign up" />
        </>
      ) : null}
      {request.isError && !unknownEmail ? (
        <Notice message={authErrorMessage(request.error, SEND_FAILED)} />
      ) : null}
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        autoComplete="email"
        autoCapitalize="none"
        keyboardType="email-address"
        textContentType="emailAddress"
        onSubmitEditing={submit}
      />
      <Button
        label="Send code"
        pendingLabel="Sending…"
        isPending={request.isPending}
        onPress={submit}
      />
      <TextLink href={AUTH_ROUTES.login} label="Back to log in" />
    </AuthScreen>
  );
}
