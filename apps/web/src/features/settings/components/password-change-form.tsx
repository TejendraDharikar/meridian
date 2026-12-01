"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { TooManyAttemptsNote } from "@/features/auth/components/too-many-attempts-note";
import { getBodyFieldErrors, getProblemMessage, isTooManyRequests } from "@/lib/problem";
import { useChangePassword } from "../api/use-account-mutations";
import { changePasswordFormSchema, type ChangePasswordFormValues } from "../account-schemas";
import type { AccountFormProps } from "./account-row";
import { FormButtons } from "./name-form";

export const WRONG_PASSWORD_MESSAGE = "That password is incorrect.";

/** Current password, then a new one. Other devices are logged out; this one stays in. */
export function PasswordChangeForm({ onDone, onCancel }: AccountFormProps) {
  const changePassword = useChangePassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({ resolver: zodResolver(changePasswordFormSchema) });

  const serverErrors = getBodyFieldErrors(changePassword.error);
  const hasOtherError =
    changePassword.isError && serverErrors.size === 0 && !isTooManyRequests(changePassword.error);

  const onSubmit = handleSubmit((values) => {
    changePassword.mutate(
      { body: values },
      {
        onSuccess: () => {
          onDone("Password changed. Other devices were logged out.");
        },
      },
    );
  });

  return (
    <form
      aria-label="Change password"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {hasOtherError ? (
        <FormAlert>
          {getProblemMessage(
            changePassword.error,
            "Could not change your password. Please try again.",
          )}
        </FormAlert>
      ) : null}
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        error={
          errors.currentPassword?.message ??
          (serverErrors.has("currentPassword") ? WRONG_PASSWORD_MESSAGE : undefined)
        }
        {...register("currentPassword")}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        hint="At least 12 characters."
        error={errors.newPassword?.message ?? serverErrors.get("newPassword")}
        {...register("newPassword")}
      />
      <TooManyAttemptsNote error={changePassword.error} />
      <FormButtons
        isPending={changePassword.isPending}
        submitLabel="Change password"
        onCancel={onCancel}
      />
    </form>
  );
}
