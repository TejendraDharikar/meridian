"use client";

import { useSyncExternalStore } from "react";
import { useApiClient } from "@/lib/api-client-context";

// Warn only near the end, so the note does not nag on every normal sign-in.
const WARN_AT_OR_BELOW = 3;
const SECONDS_PER_MINUTE = 60;

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * "3 attempts left. The count resets in 9 minutes." Shown on the sign-in screens once few
 * attempts remain, so the user is not surprised by the rate limit. At zero the API's own
 * "Too many attempts" error says how long to wait.
 */
export function AttemptsLeftNote() {
  const { authAttempts } = useApiClient();
  const attempts = useSyncExternalStore(authAttempts.subscribe, authAttempts.get, () => undefined);
  const shouldWarn =
    attempts !== undefined && attempts.remaining > 0 && attempts.remaining <= WARN_AT_OR_BELOW;
  const minutes = Math.max(1, Math.ceil((attempts?.resetSeconds ?? 0) / SECONDS_PER_MINUTE));

  // The live region is always rendered, so screen readers announce the text when it appears.
  return (
    <p role="status" className="text-center text-sm text-ink/75">
      {shouldWarn
        ? `${plural(attempts.remaining, "attempt")} left. The count resets in ${plural(minutes, "minute")}.`
        : null}
    </p>
  );
}
