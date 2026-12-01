"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { CodeField } from "@/features/auth/components/code-field";
import { ResendCodeButton } from "@/features/auth/components/resend-code-button";
import { TooManyAttemptsNote } from "@/features/auth/components/too-many-attempts-note";
import type { VerifyCodeFormValues } from "@/features/auth/schemas";
import { getBodyFieldErrors, getProblemMessage, isProblem, isTooManyRequests } from "@/lib/problem";
import { useConfirmEmailChange, useRequestEmailChange } from "../api/use-account-mutations";
import {
  changeEmailFormSchema,
  confirmEmailFormSchema,
  type ChangeEmailFormValues,
} from "../account-schemas";
import type { AccountFormProps } from "./account-row";
import { FormButtons } from "./name-form";
import { WRONG_PASSWORD_MESSAGE } from "./password-change-form";

const HTTP_CONFLICT = 409;
const EMAIL_TAKEN_MESSAGE = "Another account already uses this email.";
const WRONG_CODE_MESSAGE = "That code is incorrect or has expired. Ask for a new one.";

function isConflict(error: unknown): boolean {
  return isProblem(error) && error.status === HTTP_CONFLICT;
}

interface PendingChange {
  newEmail: string;
  currentPassword: string;
}

/**
 * Two steps: the new address and current password, then the code sent to that address. Nothing
 * changes until the code is right; the old address then gets a notice.
 */
export function EmailChangeForm({ onDone, onCancel }: AccountFormProps) {
  const [pending, setPending] = useState<PendingChange | null>(null);
  return pending ? (
    <ConfirmStep pending={pending} onDone={onDone} onCancel={onCancel} />
  ) : (
    <RequestStep onSent={setPending} onCancel={onCancel} />
  );
}

function RequestStep({
  onSent,
  onCancel,
}: Readonly<{ onSent: (pending: PendingChange) => void; onCancel: () => void }>) {
  const requestChange = useRequestEmailChange();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangeEmailFormValues>({ resolver: zodResolver(changeEmailFormSchema) });

  const serverErrors = getBodyFieldErrors(requestChange.error);
  const newEmailError =
    errors.newEmail?.message ??
    (isConflict(requestChange.error)
      ? EMAIL_TAKEN_MESSAGE
      : serverErrors.has("newEmail")
        ? "That is already your email."
        : undefined);
  const hasOtherError =
    requestChange.isError &&
    serverErrors.size === 0 &&
    !isConflict(requestChange.error) &&
    !isTooManyRequests(requestChange.error);

  const onSubmit = handleSubmit((values) => {
    requestChange.mutate(
      { body: values },
      {
        onSuccess: ({ email }) => {
          onSent({ newEmail: email, currentPassword: values.currentPassword });
        },
      },
    );
  });

  return (
    <form
      aria-label="Change email"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {hasOtherError ? (
        <FormAlert>
          {getProblemMessage(requestChange.error, "Could not send a code. Please try again.")}
        </FormAlert>
      ) : null}
      <TextField
        label="New email"
        type="email"
        autoComplete="email"
        error={newEmailError}
        {...register("newEmail")}
      />
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        error={
          errors.currentPassword?.message ??
          (serverErrors.has("currentPassword") ? WRONG_PASSWORD_MESSAGE : undefined)
        }
        {...register("currentPassword")}
      />
      <TooManyAttemptsNote error={requestChange.error} />
      <FormButtons
        isPending={requestChange.isPending}
        submitLabel="Send code"
        onCancel={onCancel}
      />
    </form>
  );
}

function ConfirmStep({
  pending,
  onDone,
  onCancel,
}: Readonly<{ pending: PendingChange } & AccountFormProps>) {
  const confirmChange = useConfirmEmailChange();
  const resend = useRequestEmailChange();
  // The password from step 1, so "Send a new code" does not ask for it again.
  const password = useRef(pending.currentPassword);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyCodeFormValues>({
    resolver: zodResolver(confirmEmailFormSchema),
    defaultValues: { code: "" },
  });

  const hasWrongCode = getBodyFieldErrors(confirmChange.error).has("code");
  const hasOtherError =
    confirmChange.isError && !hasWrongCode && !isTooManyRequests(confirmChange.error);

  const onSubmit = handleSubmit(({ code }) => {
    confirmChange.mutate(
      { body: { newEmail: pending.newEmail, code } },
      {
        onSuccess: (user) => {
          onDone(`Email changed to ${user.email}.`);
        },
      },
    );
  });

  return (
    <div className="flex flex-col gap-4">
      <form
        aria-label="Confirm new email"
        onSubmit={(event) => void onSubmit(event)}
        noValidate
        className="flex flex-col gap-4"
      >
        <p className="text-sm">
          We sent a 6-digit code to <strong className="break-all">{pending.newEmail}</strong>. It
          expires in 10 minutes.
        </p>
        {hasOtherError ? (
          <FormAlert>
            {isConflict(confirmChange.error)
              ? EMAIL_TAKEN_MESSAGE
              : getProblemMessage(
                  confirmChange.error,
                  "Could not check the code. Please try again.",
                )}
          </FormAlert>
        ) : null}
        <Controller
          control={control}
          name="code"
          render={({ field }) => (
            <CodeField
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={errors.code?.message ?? (hasWrongCode ? WRONG_CODE_MESSAGE : undefined)}
            />
          )}
        />
        <TooManyAttemptsNote error={confirmChange.error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" isPending={confirmChange.isPending} pendingLabel="Checking…">
            Confirm email
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
      <ResendCodeButton
        onResend={() => {
          resend.mutate({
            body: { newEmail: pending.newEmail, currentPassword: password.current },
          });
        }}
        isPending={resend.isPending}
        wasResent={resend.isSuccess}
      />
    </div>
  );
}
