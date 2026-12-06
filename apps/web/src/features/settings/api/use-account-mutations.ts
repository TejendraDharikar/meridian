"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { components } from "@meridian/contract";
import { authQueries } from "@/features/auth/api/auth-queries";
import { useApiClient } from "@/lib/api-client-context";
import { forgetSavedData } from "@/lib/saved-data";

type User = components["schemas"]["User"];

/** The API returns the updated user; putting it in the cache updates every screen at once. */
function useStoreCurrentUser() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return (user: User) => {
    queryClient.setQueryData(authQueries.currentUser(api).queryKey, user);
  };
}

/** Changes the password. The API logs out other devices and gives this one a new session. */
export function useChangePassword() {
  const storeCurrentUser = useStoreCurrentUser();
  return useApiClient().queryHooks.useMutation("post", "/v1/me/password", {
    onSuccess: storeCurrentUser,
  });
}

/** Email change step 1: sends a code to the new address. */
export function useRequestEmailChange() {
  return useApiClient().queryHooks.useMutation("post", "/v1/me/email");
}

/** Email change step 2: the code from the new address switches the account to it. */
export function useConfirmEmailChange() {
  const storeCurrentUser = useStoreCurrentUser();
  return useApiClient().queryHooks.useMutation("post", "/v1/me/email/verify", {
    onSuccess: storeCurrentUser,
  });
}

/** Deletes the account. The cache and the device's saved copy go too, so nothing of it stays. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("delete", "/v1/me", {
    onSuccess: () => {
      forgetSavedData(queryClient);
    },
  });
}
