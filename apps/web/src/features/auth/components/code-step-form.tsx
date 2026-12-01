"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { getBodyFieldErrors, getProblemMessage, isTooManyRequests } from "@/lib/problem";
import { withEmail } from "../routes";
import { verifyCodeFormSchema, type VerifyCodeFormValues } from "../schemas";
import { CodeField } from "./code-field";
import { ResendCodeButton } from "./resend-code-button";
import { TooManyAttemptsNote } from "./too-many-attempts-note";

const WRONG_CODE_MESSAGE = "That code is incorrect or has expired. Ask for a new one.";
const LINK_CLASSES = "font-semibold text-accent underline underline-offset-4";

export interface CodeStepFormProps {
  /** Where the code was sent, from the previous step's URL. */
  email: string;
  /** Step 1 of the same flow, where the user can correct the email. */
  changeEmailPath: string;
  onVerify: (values: { email: string; code: string }) => void;
  isVerifying: boolean;
  verifyError: unknown;
  onResend: (email: string) => void;
  isResending: boolean;
  wasResent: boolean;
}

/** Step 2 of sign-up and password reset: enter the 6-digit code from the email. */
export function CodeStepForm(props: CodeStepFormProps) {
  if (!props.email) return <MissingEmail changeEmailPath={props.changeEmailPath} />;
  return <CodeEntry {...props} />;
}

function CodeEntry(props: CodeStepFormProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyCodeFormValues>({
    resolver: zodResolver(verifyCodeFormSchema),
    defaultValues: { code: "" },
  });

  const hasServerCodeError = getBodyFieldErrors(props.verifyError).has("code");
  const hasOtherError =
    Boolean(props.verifyError) && !hasServerCodeError && !isTooManyRequests(props.verifyError);
  const onSubmit = handleSubmit(({ code }) => {
    props.onVerify({ email: props.email, code });
  });

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-5">
        {hasOtherError ? (
          <FormAlert>
            {getProblemMessage(props.verifyError, "Could not check the code. Please try again.")}
          </FormAlert>
        ) : null}
        <p className="text-sm">
          Wrong address?{" "}
          <Link href={withEmail(props.changeEmailPath, props.email)} className={LINK_CLASSES}>
            Change email
          </Link>
        </p>
        <Controller
          control={control}
          name="code"
          render={({ field }) => (
            <CodeField
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={errors.code?.message ?? (hasServerCodeError ? WRONG_CODE_MESSAGE : undefined)}
            />
          )}
        />
        <TooManyAttemptsNote error={props.verifyError} />
        <Button type="submit" isPending={props.isVerifying} pendingLabel="Checking…">
          Continue
        </Button>
      </form>
      <ResendCodeButton
        onResend={() => {
          props.onResend(props.email);
        }}
        isPending={props.isResending}
        wasResent={props.wasResent}
      />
    </div>
  );
}

/** Reached without an email in the URL (for example a bookmark), so there is nothing to check. */
function MissingEmail({ changeEmailPath }: Readonly<{ changeEmailPath: string }>) {
  return (
    <div className="flex flex-col gap-5">
      <FormAlert>We don&apos;t know which email the code went to.</FormAlert>
      <Link href={changeEmailPath} className={`text-center ${LINK_CLASSES}`}>
        Start again
      </Link>
    </div>
  );
}
