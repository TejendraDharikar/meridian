import type { ReactNode } from "react";

/**
 * Re-mounted by Next on every tab switch, so each screen's sections rise in one after another.
 * See `stagger-entrance` in globals.css.
 */
export default function AppTemplate({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="stagger-entrance">{children}</div>;
}
