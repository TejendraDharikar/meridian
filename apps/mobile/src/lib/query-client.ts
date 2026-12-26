import { QueryClient } from "@tanstack/react-query";
import { isProblem } from "./problem";
import { SAVED_DATA_MAX_AGE_MS } from "./saved-data";

const MAX_RETRIES = 2;

/**
 * The server's own answers (problem details) are not retried: asking again gets the same answer.
 * Dropped connections are, a couple of times.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => !isProblem(error) && failureCount < MAX_RETRIES,
        // As long as the phone keeps saved data; the default 5 minutes would drop unused queries
        // from the saved copy too.
        gcTime: SAVED_DATA_MAX_AGE_MS,
      },
      // Most changes need a connection. Offline they fail at once, so the form shows its error and
      // keeps what was typed, instead of waiting silently.
      mutations: { retry: false, networkMode: "always" },
    },
  });
}
