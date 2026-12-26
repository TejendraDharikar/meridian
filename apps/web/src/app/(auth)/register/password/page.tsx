import type { Metadata } from "next";
import { SignUpPasswordForm } from "@/features/auth/components/sign-up-steps";
import { StepIndicator } from "@/features/auth/components/step-indicator";

export const metadata: Metadata = {
  title: "Choose a password · Meridian",
  robots: { index: false },
};

export default function RegisterPasswordPage() {
  return (
    <>
      <StepIndicator step={3} />
      <h1 className="mb-2 font-display text-2xl font-bold">Choose a password</h1>
      <p className="mb-6">
        Your email is confirmed. Pick a password to finish creating your account.
      </p>
      <SignUpPasswordForm />
    </>
  );
}
