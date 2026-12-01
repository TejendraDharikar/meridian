import type { ReactNode } from "react";

/** Form-level error, announced immediately by screen readers. */
export function FormAlert({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
      {children}
    </div>
  );
}
