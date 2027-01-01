import type { components } from "@meridian/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { loadAllPages } from "@/lib/pages";
import { useServices } from "@/lib/services";
import type { Plan } from "./types";

type Schemas = components["schemas"];

const PLANS_KEY = ["plans"] as const;
const COMPLETE_PLAN_KEY = ["complete-plan"] as const;

/** Every plan by start date. The screen filters them itself, so it can show counts. */
export function usePlans() {
  const { api } = useServices();
  return useQuery({
    queryKey: PLANS_KEY,
    queryFn: () =>
      loadAllPages(async (query) => dataOrThrow(await api.GET("/v1/plans", { params: { query } }))),
  });
}

export function useInvalidatePlans() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PLANS_KEY });
}

// Changes to plans need a connection (ADR 0033).

export function useCreatePlan() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidatePlans(),
    mutationFn: async (body: Schemas["CreatePlanRequest"]) =>
      dataOrThrow(await api.POST("/v1/plans", { body })),
  });
}

export function useUpdatePlan() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidatePlans(),
    mutationFn: async ({ planId, body }: { planId: string; body: Schemas["UpdatePlanRequest"] }) =>
      dataOrThrow(await api.PATCH("/v1/plans/{planId}", { params: { path: { planId } }, body })),
  });
}

export function useDeletePlan() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidatePlans(),
    mutationFn: async (planId: string) => {
      throwIfProblem(await api.DELETE("/v1/plans/{planId}", { params: { path: { planId } } }));
    },
  });
}

/** Marks a plan done or reopens it. It shows at once, and goes back if the save fails. */
export function useCompletePlan() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: COMPLETE_PLAN_KEY,
    // One at a time, so quick presses reach the server in order.
    scope: { id: COMPLETE_PLAN_KEY[0] },
    mutationFn: async ({ planId, isCompleted }: { planId: string; isCompleted: boolean }) =>
      dataOrThrow(
        await api.PATCH("/v1/plans/{planId}", {
          params: { path: { planId } },
          body: { isCompleted },
        }),
      ),
    onMutate: async ({ planId, isCompleted }) => {
      await queryClient.cancelQueries({ queryKey: PLANS_KEY });
      const previous = queryClient.getQueryData<Plan[]>(PLANS_KEY);
      const completedAt = isCompleted ? new Date().toISOString() : null;
      queryClient.setQueryData<Plan[]>(PLANS_KEY, (plans) =>
        plans?.map((plan) => (plan.id === planId ? { ...plan, completedAt } : plan)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(PLANS_KEY, context?.previous);
    },
    onSettled: async () => {
      // While another press waits its turn, the server's list would briefly undo it.
      if (queryClient.isMutating({ mutationKey: COMPLETE_PLAN_KEY }) > 1) return;
      await queryClient.invalidateQueries({ queryKey: PLANS_KEY });
    },
  });
}
