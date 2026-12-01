"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import { authQueries } from "./auth-queries";

export function useCurrentUser() {
  return useQuery(authQueries.currentUser(useApiClient()));
}
