import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { StepIndicator } from "@/features/auth/components/step-indicator";
import { readEmailParam } from "@/features/auth/search-params";

export const metadata: Metadata = { title: "Forgot password · Meridian", robots: { index: false } };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <>
      <StepIndicator step={1} />
      <h1 className="mb-6 font-display text-2xl font-bold">Forgot your password?</h1>
      <ForgotPasswordForm email={readEmailParam(await searchParams)} />
    </>
  );
}
