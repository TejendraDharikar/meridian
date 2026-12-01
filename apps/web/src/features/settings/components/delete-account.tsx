"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { LOGIN_PATH } from "@/features/auth/routes";
import { TooManyAttemptsNote } from "@/features/auth/components/too-many-attempts-note";
import { getBodyFieldErrors, getProblemMessage, isTooManyRequests } from "@/lib/problem";
import { useDeleteAccount } from "../api/use-account-mutations";
import { deleteAccountFormSchema, type DeleteAccountFormValues } from "../account-schemas";
import { WRONG_PASSWORD_MESSAGE } from "./password-change-form";

/** Where login shows "Your account has been deleted". */
export const ACCOUNT_DELETED_PATH = `${LOGIN_PATH}?deleted=1`;

const DELETED_DATA = [
  "every activity, transaction, plan, project and metric",
  "your categories and settings",
  "your sign-in on every device",
] as const;

/**
 * The danger zone: says exactly what goes, suggests downloading the data first and asks for the
 * password before deleting.
 */
export function DeleteAccount() {
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">
        Deleting your account removes everything in it. It cannot be undone. Download your data
        under <strong>Your data</strong> first if you want to keep it.
      </p>
      {isConfirming ? (
        <DeleteAccountForm
          onCancel={() => {
            setIsConfirming(false);
          }}
        />
      ) : (
        <Button
          variant="danger"
          className="w-full sm:w-auto sm:self-start"
          onClick={() => {
            setIsConfirming(true);
          }}
        >
          Delete account
        </Button>
      )}
    </div>
  );
}

function DeleteAccountForm({ onCancel }: Readonly<{ onCancel: () => void }>) {
  const router = useRouter();
  const deleteAccount = useDeleteAccount();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DeleteAccountFormValues>({ resolver: zodResolver(deleteAccountFormSchema) });

  const serverErrors = getBodyFieldErrors(deleteAccount.error);
  const hasOtherError =
    deleteAccount.isError && serverErrors.size === 0 && !isTooManyRequests(deleteAccount.error);

  const onSubmit = handleSubmit((values) => {
    deleteAccount.mutate(
      { body: values },
      {
        onSuccess: () => {
          router.replace(ACCOUNT_DELETED_PATH);
        },
      },
    );
  });

  return (
    <form
      aria-label="Delete account"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4 rounded-2xl bg-danger/5 p-4 ring-1 ring-danger/30 motion-safe:animate-row-in"
    >
      <div className="text-sm">
        <p className="font-semibold">This permanently deletes:</p>
        <ul className="mt-1 list-disc pl-5">
          {DELETED_DATA.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-2 text-ink/75">
          Encrypted backups keep a copy for up to 90 days, then it is gone for good.
        </p>
      </div>
      {hasOtherError ? (
        <FormAlert>
          {getProblemMessage(
            deleteAccount.error,
            "Could not delete your account. Please try again.",
          )}
        </FormAlert>
      ) : null}
      <PasswordField
        label="Your password"
        autoComplete="current-password"
        error={
          errors.password?.message ??
          (serverErrors.has("password") ? WRONG_PASSWORD_MESSAGE : undefined)
        }
        {...register("password")}
      />
      <TooManyAttemptsNote error={deleteAccount.error} />
      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          variant="danger"
          isPending={deleteAccount.isPending}
          pendingLabel="Deleting…"
        >
          Delete my account
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Keep my account
        </Button>
      </div>
    </form>
  );
}
