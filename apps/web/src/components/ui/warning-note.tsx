import type { ReactNode } from "react";

/**
 * A problem the user can fix or wait out, shown in the warning colour next to the field it is
 * about. Announced immediately by screen readers. Links inside should inherit the colour, because
 * the accent is too faint on the warning tint.
 */
export function WarningNote({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <p role="alert" className="rounded-xl bg-warning/12 px-4 py-3 text-sm font-medium text-warning">
      {children}
    </p>
  );
}
