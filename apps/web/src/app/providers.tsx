"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LOGIN_PATH } from "@/features/auth/routes";
import { createApiClient } from "@/lib/api-client";
import { ApiClientProvider } from "@/lib/api-client-context";
import { createQueryClient } from "@/lib/query-client";

// The browser calls the API on this app's own origin; Next.js forwards /v1/* (see next.config.ts).
const SAME_ORIGIN = "";

/** Client-side providers. Each browser session gets one query client and one API client. */
export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter();
  const [queryClient] = useState(createQueryClient);
  const [apiClient] = useState(() =>
    createApiClient({
      baseUrl: SAME_ORIGIN,
      onSessionExpired: () => {
        queryClient.clear();
        router.replace(LOGIN_PATH);
      },
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={apiClient}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
}
