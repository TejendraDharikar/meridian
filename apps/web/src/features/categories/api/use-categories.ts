"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CategoryKind } from "../types";
import { categoryQueries } from "./category-queries";

export function useCategories(kind: CategoryKind) {
  return useQuery(categoryQueries.byKind(useApiClient(), kind));
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("post", "/v1/categories", {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryQueries.all() }),
  });
}

/**
 * Renaming, recolouring or deleting a category changes how other screens show their items, and a
 * delete also uncategorises them and removes the category's budget. Every query is refetched
 * rather than listing each screen here, so a new screen cannot be missed.
 */
function useRefetchEverything() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries();
}

export function useUpdateCategory() {
  const refetchEverything = useRefetchEverything();
  return useApiClient().queryHooks.useMutation("patch", "/v1/categories/{categoryId}", {
    onSuccess: refetchEverything,
  });
}

export function useDeleteCategory() {
  const refetchEverything = useRefetchEverything();
  return useApiClient().queryHooks.useMutation("delete", "/v1/categories/{categoryId}", {
    onSuccess: refetchEverything,
  });
}
