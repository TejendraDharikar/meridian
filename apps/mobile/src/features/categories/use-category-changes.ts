import type { components } from "@meridian/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useServices } from "@/lib/services";

type Schemas = components["schemas"];

// Changes to categories need a connection (ADR 0044).

/**
 * A changed category shows on transactions, budgets and charts, and a delete also takes its budget
 * along. Everything is refreshed rather than listing each screen here, so none can be missed.
 */
function useRefreshEverything() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries();
}

export function useCreateCategory() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useRefreshEverything(),
    mutationFn: async (body: Schemas["CreateCategoryRequest"]) =>
      dataOrThrow(await api.POST("/v1/categories", { body })),
  });
}

export function useUpdateCategory() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useRefreshEverything(),
    mutationFn: async ({
      categoryId,
      ...body
    }: Schemas["UpdateCategoryRequest"] & { categoryId: string }) =>
      dataOrThrow(
        await api.PATCH("/v1/categories/{categoryId}", {
          params: { path: { categoryId } },
          body,
        }),
      ),
  });
}

export function useDeleteCategory() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useRefreshEverything(),
    mutationFn: async (categoryId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/categories/{categoryId}", { params: { path: { categoryId } } }),
      );
    },
  });
}
