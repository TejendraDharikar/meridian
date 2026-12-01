import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { AttemptsLeftNote } from "@/features/auth/components/attempts-left-note";

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-4 py-12">
      <p className="flex items-center justify-center gap-3 font-display text-4xl font-bold tracking-tight">
        <BrandMark className="size-12" />
        Meridian
      </p>
      <div className="rounded-3xl bg-surface p-6 shadow-sm sm:p-8">{children}</div>
      <AttemptsLeftNote />
    </main>
  );
}
