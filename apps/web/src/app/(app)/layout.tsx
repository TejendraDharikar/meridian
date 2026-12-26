import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProtectedShell } from "@/features/auth/components/protected-shell";

/** Personal pages stay out of search results. */
export const metadata: Metadata = { robots: { index: false } };

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <ProtectedShell>{children}</ProtectedShell>;
}
