"use client";

import { useApiClient } from "@/lib/api-client-context";
import { useInvalidateMoney } from "./use-money-invalidation";

export function useCreateTransaction() {
  const invalidate = useInvalidateMoney();
  return useApiClient().queryHooks.useMutation("post", "/v1/transactions", {
    onSuccess: invalidate,
  });
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateMoney();
  return useApiClient().queryHooks.useMutation("patch", "/v1/transactions/{transactionId}", {
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateMoney();
  return useApiClient().queryHooks.useMutation("delete", "/v1/transactions/{transactionId}", {
    onSuccess: invalidate,
  });
}
