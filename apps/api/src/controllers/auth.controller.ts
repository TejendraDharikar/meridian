import type { Request, Response } from "express";
import { UnauthorizedError } from "../errors/app-errors.js";
import { getContractBody } from "../http/contract-types.js";
import {
  clearSessionCookies,
  clearTicketCookie,
  readRefreshToken,
  readTicket,
  type SessionCookieConfig,
  setSessionCookies,
  setTicketCookie,
} from "../http/session-cookies.js";
import type { AuthService } from "../services/auth.service.js";
import type { PasswordResetService } from "../services/password-reset.service.js";
import type { RegistrationService } from "../services/registration.service.js";
import type { AuthResult } from "../services/session.js";
import type { SessionService } from "../services/session.service.js";
import { TICKET_TTL_MS } from "../services/verification-code.service.js";
import { toUserResponse } from "./user-response.js";

const HTTP_ACCEPTED = 202;
const HTTP_NO_CONTENT = 204;

export interface AuthControllerServices {
  auth: AuthService;
  registration: RegistrationService;
  passwordReset: PasswordResetService;
  sessions: SessionService;
}

type Handler = (req: Request, res: Response) => Promise<void>;

// Function properties (not methods) so handlers can be passed to Express without binding `this`.
export interface AuthController {
  register: Handler;
  verifyEmail: Handler;
  completeRegistration: Handler;
  resendVerificationCode: Handler;
  login: Handler;
  refresh: Handler;
  logout: Handler;
  requestPasswordReset: Handler;
  verifyPasswordResetCode: Handler;
  confirmPasswordReset: Handler;
}

export function createAuthController(
  services: AuthControllerServices,
  cookieConfig: SessionCookieConfig,
): AuthController {
  const sendLoggedIn = (res: Response, { user, session }: AuthResult) => {
    clearTicketCookie(res, cookieConfig);
    setSessionCookies(res, session, cookieConfig);
    res.json(toUserResponse(user));
  };

  const sendTicket = (res: Response, ticket: string) => {
    setTicketCookie(res, ticket, { ...cookieConfig, ticketTtlMs: TICKET_TTL_MS });
    res.status(HTTP_NO_CONTENT).end();
  };

  /** The ticket from the code step, or 401 telling the user to start that step again. */
  const requireTicket = (req: Request): string => {
    const ticket = readTicket(req);
    if (!ticket) throw new UnauthorizedError("This step has expired. Please start again.");
    return ticket;
  };

  return {
    register: async (req, res) => {
      const pending = await services.registration.register(getContractBody<"register">(req));
      res.status(HTTP_ACCEPTED).json(pending);
    },

    verifyEmail: async (req, res) => {
      const { email, code } = getContractBody<"verifyEmail">(req);
      sendTicket(res, await services.registration.verifyEmail(email, code));
    },

    completeRegistration: async (req, res) => {
      const { password } = getContractBody<"completeRegistration">(req);
      sendLoggedIn(
        res,
        await services.registration.completeRegistration(requireTicket(req), password),
      );
    },

    resendVerificationCode: async (req, res) => {
      const { email } = getContractBody<"resendVerificationCode">(req);
      res.status(HTTP_ACCEPTED).json(await services.registration.resendVerificationCode(email));
    },

    login: async (req, res) => {
      const { email, password } = getContractBody<"login">(req);
      sendLoggedIn(res, await services.auth.login(email, password));
    },

    refresh: async (req, res) => {
      const refreshToken = readRefreshToken(req);
      if (!refreshToken) throw new UnauthorizedError("Not logged in");
      try {
        setSessionCookies(res, await services.sessions.refresh(refreshToken), cookieConfig);
      } catch (error) {
        // A dead refresh token should not linger in the browser.
        clearSessionCookies(res, cookieConfig);
        throw error;
      }
      res.status(HTTP_NO_CONTENT).end();
    },

    logout: async (req, res) => {
      await services.sessions.end(readRefreshToken(req));
      clearSessionCookies(res, cookieConfig);
      res.status(HTTP_NO_CONTENT).end();
    },

    requestPasswordReset: async (req, res) => {
      const { email } = getContractBody<"requestPasswordReset">(req);
      res.status(HTTP_ACCEPTED).json(await services.passwordReset.requestReset(email));
    },

    verifyPasswordResetCode: async (req, res) => {
      const { email, code } = getContractBody<"verifyPasswordResetCode">(req);
      sendTicket(res, await services.passwordReset.verifyCode(email, code));
    },

    confirmPasswordReset: async (req, res) => {
      const { password } = getContractBody<"confirmPasswordReset">(req);
      sendLoggedIn(res, await services.passwordReset.confirmReset(requireTicket(req), password));
    },
  };
}
