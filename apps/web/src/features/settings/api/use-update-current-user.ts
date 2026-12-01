"use client";

import { useQueryClient } from "@tanstack/react-query";
import { authQueries } from "@/features/auth/api/auth-queries";
import { useInvalidateMoney } from "@/features/money/api/use-money-invalidation";
import { useApiClient } from "@/lib/api-client-context";

/** Saves profile settings. Money totals default to the user's currency, so they refetch too. */
export function useUpdateCurrentUser() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return api.queryHooks.useMutation("patch", "/v1/me", {
    onSuccess: async (user) => {
      queryClient.setQueryData(authQueries.currentUser(api).queryKey, user);
      await invalidateMoney();
    },
  });
}
