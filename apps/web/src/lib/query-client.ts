import { onlineManager, QueryClient } from "@tanstack/react-query";
import { SAVED_DATA_MAX_AGE_MS } from "./saved-data";

// Personal data changes mostly through this app, so brief caching avoids refetch storms on tab focus.
const DEFAULT_STALE_TIME_MS = 30_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME_MS,
        // As long as the device keeps saved data; the default 5 minutes would drop unused queries
        // from the saved copy too.
        gcTime: SAVED_DATA_MAX_AGE_MS,
      },
      // Most changes need a connection. Offline they fail at once, so the form shows its error and
      // keeps what was typed, instead of waiting silently. Today's and Money's saves override this
      // and wait for the connection (lib/offline-writes.ts, ADR 0025).
      mutations: { networkMode: "always" },
    },
  });
}

/**
 * TanStack Query assumes it starts online and only hears about later changes. The app can open
 * from the device without a connection, so it must know at once: offline, queries pause and show
 * saved data instead of failing after their retries.
 */
export function syncOnlineStateWithBrowser(): void {
  if (typeof navigator !== "undefined") onlineManager.setOnline(navigator.onLine);
}
