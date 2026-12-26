import { checkForm, type FieldErrors } from "@/lib/forms";
import type { Href } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextLink } from "@/components/text-link";
import { TextField } from "@/components/text-field";
import { isProblem } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { authErrorMessage } from "../auth-errors";
import { codeFormSchema } from "../schemas";
import { AuthScreen } from "./auth-screen";
import { ResendCodeButton } from "./resend-code-button";

const WRONG_CODE = "That code is incorrect or has expired. Ask for a new one.";
const CHECK_FAILED = "Could not check the code. Please try again.";
const HTTP_BAD_REQUEST = 400;
const CODE_LENGTH = 6;

interface CodeStepProps {
  title: string;
  /** The address the code went to, from step 1; missing when the screen is opened directly. */
  email: string | undefined;
  /** Step 1 of this flow, to change the email or start again. */
  restartHref: Href;
  onVerify: (code: string) => void;
  isVerifying: boolean;
  verifyError: unknown;
  onResend: () => void;
  isResending: boolean;
  wasResent: boolean;
}

/** Step 2 of sign-up and of password reset: type the 6-digit code from the email. */
export function CodeStep(props: Readonly<CodeStepProps>) {
  const colors = useColors();
  const [code, setCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  if (!props.email) {
    return (
      <AuthScreen title={props.title} step={2}>
        <Notice message="We don't know which email the code went to." />
        <TextLink href={props.restartHref} label="Start again" />
      </AuthScreen>
    );
  }

  // The API answers a wrong or expired code with 400; show it on the field, like the website.
  const isWrongCode = isProblem(props.verifyError) && props.verifyError.status === HTTP_BAD_REQUEST;
  const codeError = fieldErrors.code ?? (isWrongCode ? WRONG_CODE : undefined);

  const submit = () => {
    const checked = checkForm(codeFormSchema, { code });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (checked.ok) props.onVerify(checked.values.code);
  };

  return (
    <AuthScreen
      title={props.title}
      step={2}
      intro={`We sent a ${String(CODE_LENGTH)}-digit code to ${props.email}.`}
    >
      {props.verifyError !== null && !isWrongCode ? (
        <Notice message={authErrorMessage(props.verifyError, CHECK_FAILED)} />
      ) : null}
      <Text style={{ color: colors.inkMuted }}>Wrong address?</Text>
      <TextLink href={props.restartHref} label="Change email" />
      <TextField
        label="Code"
        value={code}
        onChangeText={setCode}
        error={codeError}
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        onSubmitEditing={submit}
      />
      <Button
        label="Continue"
        pendingLabel="Checking…"
        isPending={props.isVerifying}
        onPress={submit}
      />
      <ResendCodeButton
        onResend={props.onResend}
        isPending={props.isResending}
        wasResent={props.wasResent}
      />
    </AuthScreen>
  );
}
