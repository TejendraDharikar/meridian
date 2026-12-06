"use client";

import { useIsOffline } from "@/lib/use-is-offline";

/** Tells the user, while offline, that screens show saved data and changes cannot be sent. */
export function OfflineNotice() {
  const isOffline = useIsOffline();
  if (!isOffline) return null;
  return (
    <p role="status" className="rounded-xl bg-ink/5 px-4 py-3 text-sm font-medium">
      You&apos;re offline. You&apos;re seeing what&apos;s saved on this device, and changes need a
      connection.
    </p>
  );
}
