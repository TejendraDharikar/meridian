import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/components/register-form";
import { StepIndicator } from "@/features/auth/components/step-indicator";
import { readEmailParam } from "@/features/auth/search-params";

export const metadata: Metadata = {
  title: "Create account · Meridian",
  description: "Create a Meridian account to track your days, workouts, money, goals and habits.",
};

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <>
      <StepIndicator step={1} />
      <h1 className="mb-2 font-display text-2xl font-bold">Create your account</h1>
      <p className="mb-6">We will email you a code to confirm your address.</p>
      <RegisterForm email={readEmailParam(await searchParams)} />
    </>
  );
}
