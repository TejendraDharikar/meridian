"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import { applyColumns, moveCard, toBoardColumns } from "../board";
import type { ProjectStatus } from "../types";
import { projectQueries } from "./project-queries";

function useInvalidateProjects() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: projectQueries.all() });
}

export function useCreateProject() {
  const invalidate = useInvalidateProjects();
  return useApiClient().queryHooks.useMutation("post", "/v1/projects", { onSuccess: invalidate });
}

export function useUpdateProject() {
  const invalidate = useInvalidateProjects();
  return useApiClient().queryHooks.useMutation("patch", "/v1/projects/{projectId}", {
    onSuccess: invalidate,
  });
}

export function useDeleteProject() {
  const invalidate = useInvalidateProjects();
  return useApiClient().queryHooks.useMutation("delete", "/v1/projects/{projectId}", {
    onSuccess: invalidate,
  });
}

/**
 * Moves a card to a column and index. The cached board is reordered at once; a failure restores
 * it, and either way the board is refetched to match the server.
 */
export function useMoveProject() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const boardKey = projectQueries.board(api).queryKey;

  const mutation = api.queryHooks.useMutation("post", "/v1/projects/{projectId}/move", {
    onMutate: async ({ params, body }) => {
      const previous = queryClient.getQueryData(boardKey);
      if (previous) {
        const projects = previous.pages.flatMap((page) => page.items);
        const columns = moveCard(
          toBoardColumns(projects),
          params.path.projectId,
          body.status,
          body.position,
        );
        // One page holding the whole reordered board; the refetch on settle restores real pages.
        queryClient.setQueryData(boardKey, {
          pages: [{ items: applyColumns(projects, columns), nextCursor: null }],
          pageParams: [previous.pageParams[0] ?? ""],
        });
      }
      // revert: false keeps the optimistic board if a refetch was already running.
      await queryClient.cancelQueries({ queryKey: boardKey }, { revert: false });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(boardKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: projectQueries.all() }),
  });

  return {
    ...mutation,
    move: (projectId: string, status: ProjectStatus, position: number) => {
      mutation.mutate({ params: { path: { projectId } }, body: { status, position } });
    },
  };
}
