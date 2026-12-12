import type { Request, Response } from "express";
import { UnauthorizedError } from "../errors/app-errors.js";
import { getContractBody } from "../http/contract-types.js";
import { createClientSession } from "../http/client-session.js";
import type { SessionCookieConfig } from "../http/session-cookies.js";
import type { AuthService } from "../services/auth.service.js";
import type { PasswordResetService } from "../services/password-reset.service.js";
import type { RegistrationService } from "../services/registration.service.js";
import type { AuthResult } from "../services/session.js";
import type { SessionService } from "../services/session.service.js";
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
  const client = createClientSession(cookieConfig);

  const sendLoggedIn = (req: Request, res: Response, { user, session }: AuthResult) => {
    client.sendSignedIn(req, res, toUserResponse(user), session);
  };

  /** The ticket from the code step, or 401 telling the user to start that step again. */
  const requireTicket = (req: Request): string => {
    const ticket = client.readTicket(req);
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
      client.sendTicket(req, res, await services.registration.verifyEmail(email, code));
    },

    completeRegistration: async (req, res) => {
      const { password } = getContractBody<"completeRegistration">(req);
      sendLoggedIn(
        req,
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
      sendLoggedIn(req, res, await services.auth.login(email, password));
    },

    refresh: async (req, res) => {
      const refreshToken = client.readRefreshToken(req);
      if (!refreshToken) throw new UnauthorizedError("Not logged in");
      try {
        client.sendRefreshed(req, res, await services.sessions.refresh(refreshToken));
      } catch (error) {
        // A dead refresh token should not linger in the browser.
        client.clear(req, res);
        throw error;
      }
    },

    logout: async (req, res) => {
      await services.sessions.end(client.readRefreshToken(req));
      client.clear(req, res);
      res.status(HTTP_NO_CONTENT).end();
    },

    requestPasswordReset: async (req, res) => {
      const { email } = getContractBody<"requestPasswordReset">(req);
      res.status(HTTP_ACCEPTED).json(await services.passwordReset.requestReset(email));
    },

    verifyPasswordResetCode: async (req, res) => {
      const { email, code } = getContractBody<"verifyPasswordResetCode">(req);
      client.sendTicket(req, res, await services.passwordReset.verifyCode(email, code));
    },

    confirmPasswordReset: async (req, res) => {
      const { password } = getContractBody<"confirmPasswordReset">(req);
      sendLoggedIn(
        req,
        res,
        await services.passwordReset.confirmReset(requireTicket(req), password),
      );
    },
  };
}
