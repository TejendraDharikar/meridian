import type { components } from "@meridian/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { loadAllPages } from "@/lib/pages";
import { useServices } from "@/lib/services";
import { applyColumns, moveCard, toBoardColumns } from "./board";
import type { Project } from "./types";

type Schemas = components["schemas"];

const PROJECTS_KEY = ["projects"] as const;
const MOVE_PROJECT_KEY = ["move-project"] as const;

/** Every project. A move needs its whole section, so all pages are loaded. */
export function useProjects() {
  const { api } = useServices();
  return useQuery({
    queryKey: PROJECTS_KEY,
    queryFn: () =>
      loadAllPages(async (query) =>
        dataOrThrow(await api.GET("/v1/projects", { params: { query } })),
      ),
  });
}

function useInvalidateProjects() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
}

// Changes to projects need a connection (ADR 0033).

export function useCreateProject() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateProjects(),
    mutationFn: async (body: Schemas["CreateProjectRequest"]) =>
      dataOrThrow(await api.POST("/v1/projects", { body })),
  });
}

export function useUpdateProject() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateProjects(),
    mutationFn: async (change: { projectId: string; body: Schemas["UpdateProjectRequest"] }) =>
      dataOrThrow(
        await api.PATCH("/v1/projects/{projectId}", {
          params: { path: { projectId: change.projectId } },
          body: change.body,
        }),
      ),
  });
}

export function useDeleteProject() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateProjects(),
    mutationFn: async (projectId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/projects/{projectId}", { params: { path: { projectId } } }),
      );
    },
  });
}

/** Moves a project to a section and place. It shows at once, and goes back if the save fails. */
export function useMoveProject() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: MOVE_PROJECT_KEY,
    // One at a time: each place counts on the moves before it.
    scope: { id: MOVE_PROJECT_KEY[0] },
    mutationFn: async (move: { projectId: string; to: Schemas["MoveProjectRequest"] }) =>
      dataOrThrow(
        await api.POST("/v1/projects/{projectId}/move", {
          params: { path: { projectId: move.projectId } },
          body: move.to,
        }),
      ),
    onMutate: async ({ projectId, to }) => {
      await queryClient.cancelQueries({ queryKey: PROJECTS_KEY });
      const previous = queryClient.getQueryData<Project[]>(PROJECTS_KEY);
      queryClient.setQueryData<Project[]>(
        PROJECTS_KEY,
        (projects) =>
          projects &&
          applyColumns(
            projects,
            moveCard(toBoardColumns(projects), projectId, to.status, to.position),
          ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(PROJECTS_KEY, context?.previous);
    },
    onSettled: async () => {
      // While another move waits its turn, the server's order would briefly undo it.
      if (queryClient.isMutating({ mutationKey: MOVE_PROJECT_KEY }) > 1) return;
      await queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
    },
  });
}
