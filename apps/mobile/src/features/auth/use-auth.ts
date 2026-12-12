import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { parseAuthAttempts, RATE_LIMIT_HEADER, type AuthAttempts } from "@/lib/auth-attempts";
import { useServices } from "@/lib/services";
import type { LoginFormValues } from "./login-schema";

/** The API answered without a session, which only happens if the mobile header was lost. */
export class MissingSessionError extends Error {
  constructor() {
    super("The server did not start a session for the app.");
  }
}

/**
 * Logs in and keeps the session; the root layout then shows the signed-in screens. Also reports
 * the sign-in attempts left, from every answer, success or not.
 */
export function useLogin() {
  const { api, session } = useServices();
  const [attempts, setAttempts] = useState<AuthAttempts | undefined>();
  const mutation = useMutation({
    mutationFn: async (body: LoginFormValues) => {
      const { data, error, response } = await api.POST("/v1/auth/login", { body });
      setAttempts(parseAuthAttempts(response.headers.get(RATE_LIMIT_HEADER)));
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      if (!data.session) throw new MissingSessionError();
      await session.save(data.session);
    },
  });
  return { ...mutation, attempts };
}

/**
 * Ends the session on the server, then forgets it and every cached screen on the phone. The phone
 * forgets it even when the server cannot be reached: the person asked to be signed out here, and
 * the server's copy then simply expires (30 days at most).
 */
export function useLogout() {
  const { api, session } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async () => {
      const refreshToken = session.current()?.refreshToken;
      if (refreshToken) {
        await api.POST("/v1/auth/logout", { body: { refreshToken } }).catch(() => undefined);
      }
      await session.clear();
      queryClient.clear();
    },
  });
}
