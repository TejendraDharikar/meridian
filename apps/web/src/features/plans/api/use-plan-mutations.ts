"use client";

import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { derivePlanStatus } from "../plan-status";
import type { Plan, PlanPage } from "../types";
import { planQueries } from "./plan-queries";

function useInvalidatePlans() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: planQueries.all() });
}

export function useCreatePlan() {
  const invalidate = useInvalidatePlans();
  return useApiClient().queryHooks.useMutation("post", "/v1/plans", { onSuccess: invalidate });
}

export function useUpdatePlan() {
  const invalidate = useInvalidatePlans();
  return useApiClient().queryHooks.useMutation("patch", "/v1/plans/{planId}", {
    onSuccess: invalidate,
  });
}

export function useDeletePlan() {
  const invalidate = useInvalidatePlans();
  return useApiClient().queryHooks.useMutation("delete", "/v1/plans/{planId}", {
    onSuccess: invalidate,
  });
}

/** The loaded pages with one plan marked done or reopened, as the server will report it. */
export function withCompletion(
  data: InfiniteData<PlanPage>,
  planId: string,
  isCompleted: boolean,
  today: CalendarDate,
): InfiniteData<PlanPage> {
  const update = (plan: Plan): Plan =>
    plan.id === planId
      ? {
          ...plan,
          status: derivePlanStatus(plan, isCompleted, today),
          completedAt: plan.completedAt,
        }
      : plan;
  return { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(update) })) };
}

/**
 * Marks a plan done or reopens it. The timeline, counts and pills update at once; a failure rolls
 * back, and either way the list is refetched to match the server.
 */
export function useCompletePlan(today: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const listKey = planQueries.list(api).queryKey;

  const mutation = api.queryHooks.useMutation("patch", "/v1/plans/{planId}", {
    onMutate: async ({ params, body }) => {
      const previous = queryClient.getQueryData(listKey);
      if (previous && body.isCompleted !== undefined) {
        queryClient.setQueryData(
          listKey,
          withCompletion(previous, params.path.planId, body.isCompleted, today),
        );
      }
      // revert: false keeps the optimistic data if a refetch was already running.
      await queryClient.cancelQueries({ queryKey: listKey }, { revert: false });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(listKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: planQueries.all() }),
  });

  return {
    ...mutation,
    /** Resolves once saved or rolled back; failures surface through `isError`. */
    setCompleted: async (plan: Plan, isCompleted: boolean): Promise<void> => {
      try {
        await mutation.mutateAsync({
          params: { path: { planId: plan.id } },
          body: { isCompleted },
        });
      } catch {
        // Already rolled back in onError and shown by the screen through `isError`.
      }
    },
  };
}
