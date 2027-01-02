import { checkForm, type FieldErrors } from "@/lib/forms";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { PrivacyLink } from "@/components/privacy-link";
import { TextLink } from "@/components/text-link";
import { TextField } from "@/components/text-field";
import { getBodyFieldErrors } from "@/lib/problem";
import { authErrorMessage, isEmailTaken } from "../auth-errors";
import { AuthScreen } from "../components/auth-screen";
import { AUTH_ROUTES } from "../routes";
import { registerFormSchema } from "../schemas";
import { useRegister } from "../use-auth";

const REGISTER_FAILED = "Could not create your account. Please try again.";

/** The phone's time zone, so "today" matches the person's clock from the first day. */
function detectTimeZone(): string | undefined {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

/** Sign-up step 1: name and email. The API emails a code to the address. */
export function RegisterScreen() {
  const router = useRouter();
  const registerUser = useRegister();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const serverFieldErrors = getBodyFieldErrors(registerUser.error);
  const emailTaken = isEmailTaken(registerUser.error);
  const hasOtherError = registerUser.isError && !emailTaken && serverFieldErrors.size === 0;

  const submit = () => {
    const checked = checkForm(registerFormSchema, { displayName, email });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const timeZone = detectTimeZone();
    registerUser.mutate(
      { ...checked.values, ...(timeZone ? { timeZone } : {}) },
      {
        onSuccess: (pending) => {
          router.push({ pathname: AUTH_ROUTES.registerVerify, params: { email: pending.email } });
        },
      },
    );
  };

  return (
    <AuthScreen title="Create your account" step={1}>
      {emailTaken ? (
        <>
          <Notice message="An account with this email already exists." />
          <TextLink href={AUTH_ROUTES.login} label="Log in instead" />
        </>
      ) : null}
      {hasOtherError ? (
        <Notice message={authErrorMessage(registerUser.error, REGISTER_FAILED)} />
      ) : null}
      <TextField
        label="Name"
        value={displayName}
        onChangeText={setDisplayName}
        error={fieldErrors.displayName ?? serverFieldErrors.get("displayName")}
        autoComplete="name"
        textContentType="name"
      />
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email ?? serverFieldErrors.get("email")}
        autoComplete="email"
        autoCapitalize="none"
        keyboardType="email-address"
        textContentType="emailAddress"
        onSubmitEditing={submit}
      />
      <Button
        label="Continue"
        pendingLabel="Sending code…"
        isPending={registerUser.isPending}
        onPress={submit}
      />
      <TextLink href={AUTH_ROUTES.login} label="Already have an account? Log in" />
      <PrivacyLink />
    </AuthScreen>
  );
}
