"use client";

import { Button } from "@/components/ui/button";

interface ErrorScreenProps {
  retry: () => void;
}

/**
 * What a page shows when it crashes while rendering. The error itself is not shown: in production
 * it is a generic message, and the server log has the details.
 */
export function ErrorScreen({ retry }: ErrorScreenProps) {
  return (
    <section
      aria-labelledby="error-heading"
      className="flex flex-col items-start gap-4 rounded-3xl bg-surface p-6 shadow-sm"
    >
      <h1 id="error-heading" className="font-display text-3xl font-bold">
        Something went wrong
      </h1>
      <p className="text-ink/75">
        This page hit an unexpected problem. Your data is safe. Try again, and if it keeps
        happening, reload the page.
      </p>
      <Button onClick={retry}>Try again</Button>
    </section>
  );
}
