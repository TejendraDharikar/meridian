"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { components } from "@meridian/contract";
import { useApiClient } from "@/lib/api-client-context";
import { forgetSavedData } from "@/lib/saved-data";
import { authQueries } from "./auth-queries";

type User = components["schemas"]["User"];

/**
 * After any call that logs a user in: drop what an earlier user left in the cache and saved on
 * this device, then seed the cache with the user the API returned.
 */
function useBeginSession() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return (user: User) => {
    forgetSavedData(queryClient);
    queryClient.setQueryData(authQueries.currentUser(api).queryKey, user);
  };
}

export function useLogin() {
  const beginSession = useBeginSession();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/login", {
    onSuccess: beginSession,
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
  const beginSession = useBeginSession();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/complete-registration", {
    onSuccess: beginSession,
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
  const beginSession = useBeginSession();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/password-reset/confirm", {
    onSuccess: beginSession,
  });
}

/** Logs out and drops the cache and the device's saved copy, so the next user sees none of it. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("post", "/v1/auth/logout", {
    // Logging out must work offline too: the device's data is removed whatever the API says.
    networkMode: "always",
    onSettled: () => {
      forgetSavedData(queryClient);
    },
  });
}
