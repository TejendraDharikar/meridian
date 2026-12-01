import { QueryClient } from "@tanstack/react-query";

// Personal data changes mostly through this app, so brief caching avoids refetch storms on tab focus.
const DEFAULT_STALE_TIME_MS = 30_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: DEFAULT_STALE_TIME_MS },
    },
  });
}
