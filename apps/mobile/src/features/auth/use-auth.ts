import type { components } from "@meridian/contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { parseAuthAttempts, RATE_LIMIT_HEADER, type AuthAttempts } from "@/lib/auth-attempts";
import { useServices } from "@/lib/services";
import type { SessionKeeper } from "@/lib/session";

type Schemas = components["schemas"];
type EmailBody = Schemas["EmailOnlyRequest"];
type CodeBody = Schemas["VerifyCodeRequest"];
type PasswordBody = Schemas["ChoosePasswordRequest"];

/** The API answered without a session or ticket, which only happens if the mobile header was lost. */
export class MissingSessionError extends Error {
  constructor() {
    super("The server did not hand the app what it needs to sign in.");
  }
}

interface ApiResult<Data> {
  data?: Data;
  error?: unknown;
}

/** The answer's data, or the server's problem thrown so the mutation shows it. */
function dataOrThrow<Data>({ data, error }: ApiResult<Data>): Data {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
  if (error !== undefined) throw error;
  if (data === undefined) throw new MissingSessionError();
  return data;
}

/** Keeps the session a sign-in step started; the root layout then shows the signed-in screens. */
async function keepSession(session: SessionKeeper, user: Schemas["SignedInUser"]): Promise<void> {
  if (!user.session) throw new MissingSessionError();
  await session.save(user.session);
}

function ticketFrom(answer: Schemas["TicketResponse"]): string {
  return answer.ticket;
}

/**
 * Logs in and keeps the session. Also reports the sign-in attempts left, from every answer,
 * success or not.
 */
export function useLogin() {
  const { api, session } = useServices();
  const [attempts, setAttempts] = useState<AuthAttempts | undefined>();
  const mutation = useMutation({
    mutationFn: async (body: Schemas["LoginRequest"]) => {
      const result = await api.POST("/v1/auth/login", { body });
      setAttempts(parseAuthAttempts(result.response.headers.get(RATE_LIMIT_HEADER)));
      await keepSession(session, dataOrThrow(result));
    },
  });
  return { ...mutation, attempts };
}

/** Sign-up step 1: emails a code. Answers with the address it went to. */
export function useRegister() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: Schemas["RegisterRequest"]) =>
      dataOrThrow(await api.POST("/v1/auth/register", { body })),
  });
}

export function useResendVerificationCode() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: EmailBody) =>
      dataOrThrow(await api.POST("/v1/auth/verify-email/resend", { body })),
  });
}

/** Sign-up step 2: checks the code. Answers with the ticket for step 3. */
export function useVerifyEmail() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: CodeBody) =>
      ticketFrom(dataOrThrow(await api.POST("/v1/auth/verify-email", { body }))),
  });
}

/** Sign-up step 3: sets the password and keeps the new session. */
export function useCompleteRegistration() {
  const { api, session } = useServices();
  return useMutation({
    mutationFn: async (body: PasswordBody) => {
      await keepSession(
        session,
        dataOrThrow(await api.POST("/v1/auth/complete-registration", { body })),
      );
    },
  });
}

/** Reset step 1, and "send a new code" on step 2. */
export function useRequestPasswordReset() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: EmailBody) =>
      dataOrThrow(await api.POST("/v1/auth/password-reset/request", { body })),
  });
}

/** Reset step 2: checks the code. Answers with the ticket for step 3. */
export function useVerifyResetCode() {
  const { api } = useServices();
  return useMutation({
    mutationFn: async (body: CodeBody) =>
      ticketFrom(dataOrThrow(await api.POST("/v1/auth/password-reset/verify", { body }))),
  });
}

/** Reset step 3: sets the new password, which also signs in on this phone. */
export function useConfirmPasswordReset() {
  const { api, session } = useServices();
  return useMutation({
    mutationFn: async (body: PasswordBody) => {
      await keepSession(
        session,
        dataOrThrow(await api.POST("/v1/auth/password-reset/confirm", { body })),
      );
    },
  });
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
