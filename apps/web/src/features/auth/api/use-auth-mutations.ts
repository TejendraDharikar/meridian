"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { components } from "@meridian/contract";
import { useApiClient } from "@/lib/api-client-context";
import { authQueries } from "./auth-queries";

type User = components["schemas"]["User"];

/** After any call that logs the user in, the API returns the user, so seed the cache. */
function useStoreCurrentUser() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return (user: User) => {
    queryClient.setQueryData(authQueries.currentUser(api).queryKey, user);
  };
}

export function useLogin() {
  const storeCurrentUser = useStoreCurrentUser();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/login", {
    onSuccess: storeCurrentUser,
  });
}

/** Sign-up step 1: name and email. */
export function useRegister() {
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/register");
}

/** Sign-up step 2: the emailed code. Sets a ticket cookie for step 3; no session yet. */
export function useVerifyEmail() {
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/verify-email");
}

/** Sign-up step 3: the password. Logs the user in. */
export function useCompleteRegistration() {
  const storeCurrentUser = useStoreCurrentUser();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/complete-registration", {
    onSuccess: storeCurrentUser,
  });
}

export function useResendVerificationCode() {
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/verify-email/resend");
}

/** Reset step 1 (and "send a new code" in step 2). */
export function useRequestPasswordReset() {
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/password-reset/request");
}

/** Reset step 2: the emailed code. Sets a ticket cookie for step 3. */
export function useVerifyPasswordResetCode() {
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/password-reset/verify");
}

/** Reset step 3: the new password. Logs the user in. */
export function useConfirmPasswordReset() {
  const storeCurrentUser = useStoreCurrentUser();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/password-reset/confirm", {
    onSuccess: storeCurrentUser,
  });
}

/** Logs out and drops every cached query so the next user never sees this user's data. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/logout", {
    onSettled: () => {
      queryClient.clear();
    },
  });
}
