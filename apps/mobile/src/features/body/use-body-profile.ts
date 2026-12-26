import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import { useServices } from "@/lib/services";
import type { BodyProfile } from "./types";

const BODY_PROFILE_KEY = ["body-profile"] as const;

export function useBodyProfile() {
  const { api } = useServices();
  return useQuery({
    queryKey: BODY_PROFILE_KEY,
    queryFn: async () => dataOrThrow(await api.GET("/v1/body-profile")),
  });
}

/** Replaces every detail. It needs a connection, as other rarely changed details do. */
export function useSaveBodyProfile() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: BodyProfile) =>
      dataOrThrow(await api.PUT("/v1/body-profile", { body })),
    onSuccess: (profile) => {
      queryClient.setQueryData(BODY_PROFILE_KEY, profile);
    },
  });
}

export function useInvalidateBodyProfile() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: BODY_PROFILE_KEY });
}
