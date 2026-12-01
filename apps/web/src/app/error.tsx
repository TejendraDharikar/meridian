"use client";

import { ErrorScreen } from "@/components/error-screen";

/** Covers pages outside the app shell, such as sign-in. */
export default function RootError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <ErrorScreen retry={retry} />
    </main>
  );
}
