"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiClient } from "@/lib/api-client-context";
import { moneyQueries } from "./money-queries";
import { useInvalidateMoney } from "./use-money-invalidation";

export function useRecurringTransactions() {
  return useQuery(moneyQueries.recurring(useApiClient()));
}

/**
 * Records every repeat due up to today, then refreshes the money screens and the rules (whose next
 * dates moved). The API cannot do this on a timer because its host sleeps (ADR 0021).
 */
function useApplyDue() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await api.fetchClient.POST("/v1/recurring-transactions/apply-due");
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      return data.recorded;
    },
    onSuccess: async (recorded) => {
      await queryClient.invalidateQueries({ queryKey: moneyQueries.allRecurring() });
      if (recorded > 0) await invalidateMoney();
    },
  });
}

/** Applies due repeats once when Money opens. A failure is quiet: the next open tries again. */
export function useApplyDueOnOpen() {
  const { mutate } = useApplyDue();
  useEffect(() => {
    mutate();
  }, [mutate]);
}

/** After any change to a rule, apply due repeats: a new rule may start in the past. */
function useAfterRuleChange() {
  const applyDue = useApplyDue();
  return () => applyDue.mutateAsync();
}

export function useCreateRecurring() {
  const afterChange = useAfterRuleChange();
  return useApiClient().queryHooks.useMutation("post", "/v1/recurring-transactions", {
    onSuccess: afterChange,
  });
}

export function useUpdateRecurring() {
  const afterChange = useAfterRuleChange();
  return useApiClient().queryHooks.useMutation(
    "patch",
    "/v1/recurring-transactions/{recurringTransactionId}",
    { onSuccess: afterChange },
  );
}

export function useDeleteRecurring() {
  const afterChange = useAfterRuleChange();
  return useApiClient().queryHooks.useMutation(
    "delete",
    "/v1/recurring-transactions/{recurringTransactionId}",
    { onSuccess: afterChange },
  );
}

export function usePauseRecurring() {
  const afterChange = useAfterRuleChange();
  return useApiClient().queryHooks.useMutation(
    "post",
    "/v1/recurring-transactions/{recurringTransactionId}/pause",
    { onSuccess: afterChange },
  );
}

export function useResumeRecurring() {
  const afterChange = useAfterRuleChange();
  return useApiClient().queryHooks.useMutation(
    "post",
    "/v1/recurring-transactions/{recurringTransactionId}/resume",
    { onSuccess: afterChange },
  );
}
