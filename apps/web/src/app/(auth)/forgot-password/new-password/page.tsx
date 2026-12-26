import type { Metadata } from "next";
import { ResetNewPasswordForm } from "@/features/auth/components/password-reset-steps";
import { StepIndicator } from "@/features/auth/components/step-indicator";

export const metadata: Metadata = {
  title: "Choose a new password · Meridian",
  robots: { index: false },
};

export default function ForgotPasswordNewPage() {
  return (
    <>
      <StepIndicator step={3} />
      <h1 className="mb-2 font-display text-2xl font-bold">Choose a new password</h1>
      <p className="mb-6">Code confirmed. Pick a new password to log back in.</p>
      <ResetNewPasswordForm />
    </>
  );
}
