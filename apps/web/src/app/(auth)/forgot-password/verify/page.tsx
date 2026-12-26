import type { Metadata } from "next";
import { ResetCodeForm } from "@/features/auth/components/password-reset-steps";
import { StepIndicator } from "@/features/auth/components/step-indicator";
import { readEmailParam } from "@/features/auth/search-params";

export const metadata: Metadata = {
  title: "Check your email · Meridian",
  robots: { index: false },
};

export default async function ForgotPasswordVerifyPage({
  searchParams,
}: PageProps<"/forgot-password/verify">) {
  const email = readEmailParam(await searchParams);
  return (
    <>
      <StepIndicator step={2} />
      <h1 className="mb-2 font-display text-2xl font-bold">Check your email</h1>
      <p className="mb-6">
        We sent a 6-digit code to {email ? <strong>{email}</strong> : "your email"}. It expires in
        10 minutes.
      </p>
      <ResetCodeForm email={email} />
    </>
  );
}
