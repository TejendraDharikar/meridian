import { QueryClient } from "@tanstack/react-query";
import { isProblem } from "./problem";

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
      },
      mutations: { retry: false },
    },
  });
}
