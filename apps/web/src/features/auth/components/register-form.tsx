"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage, isProblem, isTooManyRequests } from "@/lib/problem";
import { useRegister } from "../api/use-auth-mutations";
import { LOGIN_PATH, REGISTER_VERIFY_PATH, withEmail } from "../routes";
import { registerFormSchema, type RegisterFormValues } from "../schemas";
import { TooManyAttemptsNote } from "./too-many-attempts-note";

const HTTP_CONFLICT = 409;

/** The browser's time zone, so "today" matches the user's clock from the first day. */
function detectTimeZone(): string | undefined {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
}

export function RegisterForm({ email = "" }: Readonly<{ email?: string }>) {
  const router = useRouter();
  const registerUser = useRegister();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: { displayName: "", email },
  });

  const serverFieldErrors = getBodyFieldErrors(registerUser.error);
  const isEmailTaken = isProblem(registerUser.error) && registerUser.error.status === HTTP_CONFLICT;

  const onSubmit = handleSubmit((values) => {
    const timeZone = detectTimeZone();
    registerUser.mutate(
      { body: { ...values, ...(timeZone ? { timeZone } : {}) } },
      {
        onSuccess: (pending) => {
          router.push(withEmail(REGISTER_VERIFY_PATH, pending.email));
        },
      },
    );
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-5">
      {isEmailTaken ? (
        <FormAlert>
          An account with this email already exists.{" "}
          <Link href={LOGIN_PATH} className="underline underline-offset-4">
            Log in instead
          </Link>
        </FormAlert>
      ) : registerUser.isError &&
        serverFieldErrors.size === 0 &&
        !isTooManyRequests(registerUser.error) ? (
        <FormAlert>
          {getProblemMessage(
            registerUser.error,
            "Could not create your account. Please try again.",
          )}
        </FormAlert>
      ) : null}
      <TextField
        label="Name"
        autoComplete="name"
        error={errors.displayName?.message ?? serverFieldErrors.get("displayName")}
        {...register("displayName")}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message ?? serverFieldErrors.get("email")}
        {...register("email")}
      />
      <TooManyAttemptsNote error={registerUser.error} />
      <Button type="submit" isPending={registerUser.isPending} pendingLabel="Sending code…">
        Continue
      </Button>
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href={LOGIN_PATH} className="font-semibold text-accent underline underline-offset-4">
          Log in
        </Link>
      </p>
    </form>
  );
}
