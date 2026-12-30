import type { components } from "@meridian/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MissingSessionError } from "@/features/auth/use-auth";
import { ME_KEY } from "@/features/today/use-today";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useServices } from "@/lib/services";

type Schemas = components["schemas"];

// Changes to the account need a connection: the server checks each one before it counts (ADR 0044).

/** Saves the name or the currency. Amounts are shown in the currency, so every screen refreshes. */
export function useUpdateMe() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["UpdateUserRequest"]) =>
      dataOrThrow(await api.PATCH("/v1/me", { body })),
    onSuccess: async (user) => {
      queryClient.setQueryData(ME_KEY, user);
      await queryClient.invalidateQueries();
    },
  });
}

/**
 * Changes the password. The server ends every session, this phone's too, and answers with a new
 * one. Only secure storage gets that: the query cache is saved on the phone as plain text.
 */
export function useChangePassword() {
  const { api, session } = useServices();
  return useMutation({
    mutationFn: async (body: Schemas["ChangePasswordRequest"]) => {
      const user = dataOrThrow(await api.POST("/v1/me/password", { body }));
      if (!user.session) throw new MissingSessionError();
      await session.save(user.session);
    },
  });
}

/** Email change step 1, and "send a new code" on step 2: sends a code to the new address. */
export function useRequestEmailChange() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: Schemas["ChangeEmailRequest"]) =>
      dataOrThrow(await api.POST("/v1/me/email", { body })),
  });
}

/** Email change step 2: the code from the new address switches the account to it. */
export function useConfirmEmailChange() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Schemas["ConfirmEmailChangeRequest"]) =>
      dataOrThrow(await api.POST("/v1/me/email/verify", { body })),
    onSuccess: (user) => {
      queryClient.setQueryData(ME_KEY, user);
    },
  });
}

/** Deletes the account, then everything of it on the phone; the guard then shows the login. */
export function useDeleteAccount(onDeleted: () => void) {
  const { api, session, savedData } = useServices();
  return useMutation({
    mutationFn: async (body: Schemas["DeleteAccountRequest"]) => {
      throwIfProblem(await api.DELETE("/v1/me", { body }));
      await session.clear();
      await savedData.forget();
      onDeleted();
    },
  });
}
