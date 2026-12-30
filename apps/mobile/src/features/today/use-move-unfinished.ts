import type { components } from "@meridian/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import { useServices } from "@/lib/services";
import { ALL_DAYS_KEY } from "./use-today";

type MoveRequest = components["schemas"]["MoveUnfinishedActivitiesRequest"];

/**
 * Moves every activity not done on one day to another. It needs a connection: the server decides
 * what is unfinished, as something may have been ticked on another device (ADR 0044).
 */
export function useMoveUnfinished() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: MoveRequest) =>
      dataOrThrow(await api.POST("/v1/activities/move-unfinished", { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ALL_DAYS_KEY }),
  });
}
