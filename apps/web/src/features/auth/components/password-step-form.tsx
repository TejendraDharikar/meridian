"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { getBodyFieldErrors, getProblemMessage, isProblem, isTooManyRequests } from "@/lib/problem";
import { choosePasswordFormSchema, type ChoosePasswordFormValues } from "../schemas";
import { TooManyAttemptsNote } from "./too-many-attempts-note";

const HTTP_UNAUTHORIZED = 401;

export interface PasswordStepFormProps {
  label: string;
  hint: string;
  submitLabel: string;
  onSubmit: (values: ChoosePasswordFormValues) => void;
  isPending: boolean;
  error: unknown;
  /** Where to start over when the 15-minute ticket from the code step has expired. */
  restartPath: string;
}

/** Step 3 of sign-up and password reset: choose a password, once the code has been verified. */
export function PasswordStepForm(props: PasswordStepFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChoosePasswordFormValues>({ resolver: zodResolver(choosePasswordFormSchema) });

  const isTicketExpired = isProblem(props.error) && props.error.status === HTTP_UNAUTHORIZED;
  const serverPasswordError = getBodyFieldErrors(props.error).get("password");
  const onSubmit = handleSubmit(props.onSubmit);

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-5">
      {isTicketExpired ? (
        <FormAlert>
          This step has expired.{" "}
          <Link href={props.restartPath} className="underline underline-offset-4">
            Start again
          </Link>{" "}
          to get a new code.
        </FormAlert>
      ) : props.error && !serverPasswordError && !isTooManyRequests(props.error) ? (
        <FormAlert>
          {getProblemMessage(props.error, "Could not save your password. Please try again.")}
        </FormAlert>
      ) : null}
      <PasswordField
        label={props.label}
        autoComplete="new-password"
        hint={props.hint}
        error={errors.password?.message ?? serverPasswordError}
        {...register("password")}
      />
      <TooManyAttemptsNote error={props.error} />
      <Button type="submit" isPending={props.isPending} pendingLabel="Saving…">
        {props.submitLabel}
      </Button>
    </form>
  );
}
