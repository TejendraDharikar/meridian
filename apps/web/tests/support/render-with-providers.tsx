import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { createApiClient } from "@/lib/api-client";
import { ApiClientProvider } from "@/lib/api-client-context";
import { TEST_API_BASE_URL } from "@tests/support/api-url";

/** Renders UI with real query and API clients; network calls go to MSW handlers. */
export function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const onSessionExpired = vi.fn();
  const apiClient = createApiClient({ baseUrl: TEST_API_BASE_URL, onSessionExpired });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={apiClient}>{ui}</ApiClientProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient, onSessionExpired };
}
