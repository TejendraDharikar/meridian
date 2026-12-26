"use client";

import { useIsOffline } from "@/lib/use-is-offline";

/**
 * Tells the user, while offline, that screens show saved data, and which changes can still be
 * made: Today's and Money's wait on the device (ADR 0025); the rest need a connection.
 */
export function OfflineNotice() {
  const isOffline = useIsOffline();
  if (!isOffline) return null;
  return (
    <p role="status" className="rounded-xl bg-ink/5 px-4 py-3 text-sm font-medium">
      You&apos;re offline. You&apos;re seeing what&apos;s saved on this device. Changes on Today and
      Money are kept and sent when you&apos;re back online; other changes need a connection.
    </p>
  );
}
