"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage, isProblem, isTooManyRequests } from "@/lib/problem";
import { WarningNote } from "@/components/ui/warning-note";
import { useRequestPasswordReset } from "../api/use-auth-mutations";
import { FORGOT_PASSWORD_VERIFY_PATH, LOGIN_PATH, REGISTER_PATH, withEmail } from "../routes";
import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from "../schemas";
import { TooManyAttemptsNote } from "./too-many-attempts-note";

const HTTP_NOT_FOUND = 404;
const LINK_CLASSES = "font-semibold text-accent underline underline-offset-4";

function isNotFound(error: unknown): boolean {
  return isProblem(error) && error.status === HTTP_NOT_FOUND;
}

export function ForgotPasswordForm({ email = "" }: Readonly<{ email?: string }>) {
  const router = useRouter();
  const requestReset = useRequestPasswordReset();
  // The address that had no account; the field is cleared, so the message names it.
  const [unknownEmail, setUnknownEmail] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email },
  });

  const onSubmit = handleSubmit((values) => {
    setUnknownEmail(null);
    requestReset.mutate(
      { body: values },
      {
        onSuccess: (pending) => {
          router.push(withEmail(FORGOT_PASSWORD_VERIFY_PATH, pending.email));
        },
        onError: (error) => {
          if (!isNotFound(error)) return;
          setUnknownEmail(values.email);
          setValue("email", "");
          setFocus("email");
        },
      },
    );
  });

  const hasOtherError =
    requestReset.isError &&
    !isNotFound(requestReset.error) &&
    !isTooManyRequests(requestReset.error);

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-5">
      <p>Enter your email and we will send you a code to choose a new password.</p>
      {hasOtherError ? (
        <FormAlert>
          {getProblemMessage(requestReset.error, "Could not send a code. Please try again.")}
        </FormAlert>
      ) : null}
      <div className="flex flex-col gap-2">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        {unknownEmail ? <UnknownEmailNote email={unknownEmail} /> : null}
        <TooManyAttemptsNote error={requestReset.error} />
      </div>
      <Button type="submit" isPending={requestReset.isPending} pendingLabel="Sending…">
        Send code
      </Button>
      <p className="text-center text-sm">
        <Link href={LOGIN_PATH} className={LINK_CLASSES}>
          Back to log in
        </Link>
      </p>
    </form>
  );
}

/** Shown under the emptied field when no account uses the email (ADR 0014). */
function UnknownEmailNote({ email }: Readonly<{ email: string }>) {
  return (
    <WarningNote>
      We couldn&apos;t find an account for <strong className="break-all">{email}</strong>. Try
      another email, or{" "}
      <Link
        href={withEmail(REGISTER_PATH, email)}
        className="font-semibold underline underline-offset-4"
      >
        create a new account
      </Link>{" "}
      with it.
    </WarningNote>
  );
}
