"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage, isTooManyRequests } from "@/lib/problem";
import { useLogin } from "../api/use-auth-mutations";
import { loginFormSchema, type LoginFormValues } from "../schemas";
import { FORGOT_PASSWORD_PATH, HOME_PATH, REGISTER_PATH } from "../routes";
import { TooManyAttemptsNote } from "./too-many-attempts-note";

export function LoginForm() {
  const router = useRouter();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginFormSchema) });

  const onSubmit = handleSubmit((values) => {
    login.mutate(
      { body: values },
      {
        onSuccess: () => {
          router.replace(HOME_PATH);
        },
      },
    );
  });

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-5">
      {login.isError && !isTooManyRequests(login.error) ? (
        <FormAlert>
          {getProblemMessage(login.error, "Could not log in. Please try again.")}
        </FormAlert>
      ) : null}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <TooManyAttemptsNote error={login.error} />
      <Link
        href={FORGOT_PASSWORD_PATH}
        className="-mt-2 self-end text-sm font-semibold text-accent underline underline-offset-4"
      >
        Forgot password?
      </Link>
      <Button type="submit" isPending={login.isPending} pendingLabel="Logging in…">
        Log in
      </Button>
      <p className="text-center text-sm">
        New to Meridian?{" "}
        <Link
          href={REGISTER_PATH}
          className="font-semibold text-accent underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
