import type { components } from "@meridian/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import type { CalendarMonth } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { moneyKeys } from "./use-money";

type Schemas = components["schemas"];

/** Every budget with what the month spent against it. */
export function useBudgets(month: CalendarMonth | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.budgets(month),
    enabled: month !== undefined,
    queryFn: async () =>
      dataOrThrow(await api.GET("/v1/budgets", { params: { query: { month: month ?? "" } } }))
        .items,
  });
}

export function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: moneyKeys.all });
}

// Changes to budgets need a connection (ADR 0043).

export function useCreateBudget() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMoney(),
    mutationFn: async (body: Schemas["CreateBudgetRequest"]) =>
      dataOrThrow(await api.POST("/v1/budgets", { body })),
  });
}

export function useUpdateBudget() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMoney(),
    mutationFn: async ({ budgetId, amountMinor }: { budgetId: string; amountMinor: number }) =>
      dataOrThrow(
        await api.PATCH("/v1/budgets/{budgetId}", {
          params: { path: { budgetId } },
          body: { amountMinor },
        }),
      ),
  });
}

export function useDeleteBudget() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMoney(),
    mutationFn: async (budgetId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/budgets/{budgetId}", { params: { path: { budgetId } } }),
      );
    },
  });
}
