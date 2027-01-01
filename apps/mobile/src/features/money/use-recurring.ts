import type { components } from "@meridian/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useIsOffline } from "@/lib/connection";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { moneyKeys } from "./use-money";

type Schemas = components["schemas"];

const RECURRING_KEY = ["recurring-transactions"] as const;

/** Every repeating expense and income, the next one first. */
export function useRecurringTransactions() {
  const { api } = useServices();
  return useQuery({
    queryKey: RECURRING_KEY,
    queryFn: async () => dataOrThrow(await api.GET("/v1/recurring-transactions")).items,
  });
}

export function useInvalidateRecurring() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: RECURRING_KEY });
}

/**
 * Records every repeat due up to today, then refreshes the rules (their next dates moved) and, if
 * anything was recorded, the money screens. The server cannot do this on a timer (ADR 0021).
 */
export function useApplyDueRepeats() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      dataOrThrow(await api.POST("/v1/recurring-transactions/apply-due")).recorded,
    onSuccess: async (recorded) => {
      await queryClient.invalidateQueries({ queryKey: RECURRING_KEY });
      if (recorded > 0) await queryClient.invalidateQueries({ queryKey: moneyKeys.all });
    },
  });
}

/**
 * Records due repeats when Money opens, when the date changes (the app can stay open for days) and
 * when the connection returns. A failure is quiet: the next time tries again.
 */
export function useApplyDueRepeatsOnOpen(today: CalendarDate | undefined) {
  const { mutate } = useApplyDueRepeats();
  const isOffline = useIsOffline();
  useEffect(() => {
    if (today && !isOffline) mutate();
  }, [mutate, today, isOffline]);
}

/**
 * Refreshes the rules after a change, then records what is due: a new rule may start in the past.
 * The change itself is saved by then, so a failure here must not look like the change failed.
 */
function useAfterRuleChange() {
  const queryClient = useQueryClient();
  const applyDue = useApplyDueRepeats();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: RECURRING_KEY });
    applyDue.mutate();
  };
}

// Changes to rules need a connection (ADR 0043).

export function useCreateRecurring() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRuleChange(),
    mutationFn: async (body: Schemas["CreateRecurringTransactionRequest"]) =>
      dataOrThrow(await api.POST("/v1/recurring-transactions", { body })),
  });
}

interface RuleChange {
  ruleId: string;
  body: Schemas["UpdateRecurringTransactionRequest"];
}

export function useUpdateRecurring() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRuleChange(),
    mutationFn: async ({ ruleId, body }: RuleChange) =>
      dataOrThrow(
        await api.PATCH("/v1/recurring-transactions/{recurringTransactionId}", {
          params: { path: { recurringTransactionId: ruleId } },
          body,
        }),
      ),
  });
}

export function useDeleteRecurring() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRuleChange(),
    mutationFn: async (ruleId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/recurring-transactions/{recurringTransactionId}", {
          params: { path: { recurringTransactionId: ruleId } },
        }),
      );
    },
  });
}

/** Pauses a rule, or resumes it from today; repeats missed while paused are skipped. */
export function usePauseRecurring() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRuleChange(),
    mutationFn: async ({ ruleId, isPaused }: { ruleId: string; isPaused: boolean }) => {
      const options = { params: { path: { recurringTransactionId: ruleId } } };
      return dataOrThrow(
        isPaused
          ? await api.POST("/v1/recurring-transactions/{recurringTransactionId}/pause", options)
          : await api.POST("/v1/recurring-transactions/{recurringTransactionId}/resume", options),
      );
    },
  });
}
