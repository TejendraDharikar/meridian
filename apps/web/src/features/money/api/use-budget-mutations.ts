"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import { moneyQueries } from "./money-queries";

function useInvalidateBudgets() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: moneyQueries.allBudgets() });
}

export function useCreateBudget() {
  const invalidate = useInvalidateBudgets();
  return useApiClient().queryHooks.useMutation("post", "/v1/budgets", { onSuccess: invalidate });
}

export function useUpdateBudget() {
  const invalidate = useInvalidateBudgets();
  return useApiClient().queryHooks.useMutation("patch", "/v1/budgets/{budgetId}", {
    onSuccess: invalidate,
  });
}

export function useDeleteBudget() {
  const invalidate = useInvalidateBudgets();
  return useApiClient().queryHooks.useMutation("delete", "/v1/budgets/{budgetId}", {
    onSuccess: invalidate,
  });
}
