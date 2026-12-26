"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import { useApiClient } from "@/lib/api-client-context";

const bodyProfileQuery = (api: ApiClient) => api.queryHooks.queryOptions("get", "/v1/body-profile");

export function useBodyProfile() {
  return useQuery(bodyProfileQuery(useApiClient()));
}

export function useSaveBodyProfile() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return api.queryHooks.useMutation("put", "/v1/body-profile", {
    onSuccess: (profile) => {
      queryClient.setQueryData(bodyProfileQuery(api).queryKey, profile);
    },
  });
}
