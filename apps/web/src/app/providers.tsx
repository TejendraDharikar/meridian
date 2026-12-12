"use client";

import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LOGIN_PATH } from "@/features/auth/routes";
import { registerOfflineWrites } from "@/features/offline/register-offline-writes";
import { createApiClient } from "@/lib/api-client";
import { ApiClientProvider } from "@/lib/api-client-context";
import { createQueryClient, syncOnlineStateWithBrowser } from "@/lib/query-client";
import {
  createSavedDataOptions,
  forgetSavedData,
  markRestoredDataOutOfDate,
  saveWhenLeaving,
} from "@/lib/saved-data";

// The browser calls the API on this app's own origin; Next.js forwards /v1/* (see next.config.ts).
const SAME_ORIGIN = "";

/**
 * Client-side providers. Each browser session gets one query client and one API client. The query
 * cache is saved on the device and restored on the next visit, so screens open offline, and saves
 * made offline are kept with it and sent once there is a connection (ADR 0025).
 */
export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter();
  const [queryClient] = useState(() => {
    syncOnlineStateWithBrowser();
    return createQueryClient();
  });
  const [persistOptions] = useState(createSavedDataOptions);
  const [apiClient] = useState(() => {
    const client = createApiClient({
      baseUrl: SAME_ORIGIN,
      onSessionExpired: () => {
        forgetSavedData(queryClient);
        router.replace(LOGIN_PATH);
      },
    });
    // Before the saved data is restored, so waiting saves in it know how to send themselves.
    registerOfflineWrites(client, queryClient);
    return client;
  });

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={() => {
        markRestoredDataOutOfDate(queryClient);
        saveWhenLeaving(queryClient);
        // Saves still waiting from the last visit; offline they wait for the connection.
        void queryClient.resumePausedMutations();
      }}
    >
      <ApiClientProvider client={apiClient}>{children}</ApiClientProvider>
    </PersistQueryClientProvider>
  );
}
