import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Log in · Meridian",
  description: "Log in to Meridian to plan your day, log workouts and track your money.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // Set by Settings after deleting the account (ACCOUNT_DELETED_PATH).
  const wasDeleted = (await searchParams).deleted === "1";
  return (
    <>
      {wasDeleted ? (
        <p role="status" className="mb-6 rounded-xl bg-ink/5 px-4 py-3 text-sm font-medium">
          Your account has been deleted. Thanks for using Meridian.
        </p>
      ) : null}
      <h1 className="mb-6 font-display text-2xl font-bold">Welcome back</h1>
      <LoginForm />
    </>
  );
}
