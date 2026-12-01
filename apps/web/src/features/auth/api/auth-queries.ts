import type { ApiClient } from "@/lib/api-client";

/** Query-key factory for the auth feature. Every auth query and cache update goes through here. */
export const authQueries = {
  currentUser: (api: ApiClient) => api.queryHooks.queryOptions("get", "/v1/me"),
};
