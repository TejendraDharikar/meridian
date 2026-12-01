"use client";

import { ErrorScreen } from "@/components/error-screen";

/** Shown inside the app shell, so the header and tabs still work while this screen is broken. */
export default function AppError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return <ErrorScreen retry={retry} />;
}
