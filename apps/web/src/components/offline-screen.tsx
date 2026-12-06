"use client";

import { Button } from "@/components/ui/button";

interface OfflineScreenProps {
  /** Loads the page again. Tests pass a fake, because jsdom cannot reload. */
  reload?: () => void;
}

function reloadPage() {
  window.location.reload();
}

/**
 * Shown by the service worker in place of any page that cannot load without a connection, so the
 * address bar still shows that page and "Try again" loads it.
 */
export function OfflineScreen({ reload = reloadPage }: OfflineScreenProps) {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <section
        aria-labelledby="offline-heading"
        className="flex flex-col items-start gap-4 rounded-3xl bg-surface p-6 shadow-sm"
      >
        <h1 id="offline-heading" className="font-display text-3xl font-bold">
          You&apos;re offline
        </h1>
        <p className="text-ink/75">
          Meridian needs a connection to load your data. Check your connection, then try again.
        </p>
        <Button onClick={reload}>Try again</Button>
      </section>
    </main>
  );
}
