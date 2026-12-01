"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ApiClient } from "./api-client";

const ApiClientContext = createContext<ApiClient | null>(null);

/** Provides the API client to hooks, so tests can inject one that talks to MSW. */
export function ApiClientProvider({
  client,
  children,
}: Readonly<{ client: ApiClient; children: ReactNode }>) {
  return <ApiClientContext.Provider value={client}>{children}</ApiClientContext.Provider>;
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiClientContext);
  if (!client) throw new Error("useApiClient must be used inside ApiClientProvider");
  return client;
}
