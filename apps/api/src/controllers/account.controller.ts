import type { Request, Response } from "express";
import { getContractBody } from "../http/contract-types.js";
import { createClientSession } from "../http/client-session.js";
import type { SessionCookieConfig } from "../http/session-cookies.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { AccountService } from "../services/account.service.js";
import { toUserResponse } from "./user-response.js";

const HTTP_ACCEPTED = 202;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

// Function properties (not methods) so handlers can be passed to Express without binding `this`.
export interface AccountController {
  changePassword: Handler;
  requestEmailChange: Handler;
  confirmEmailChange: Handler;
  deleteAccount: Handler;
}

export function createAccountController(
  account: AccountService,
  cookieConfig: SessionCookieConfig,
): AccountController {
  const client = createClientSession(cookieConfig);

  return {
    changePassword: async (req, res) => {
      const { currentPassword, newPassword } = getContractBody<"changePassword">(req);
      const { user, session } = await account.changePassword(
        getAuthenticatedUserId(req),
        currentPassword,
        newPassword,
      );
      // The old session was ended with the others, so this device gets the new one.
      client.sendSignedIn(req, res, toUserResponse(user), session);
    },

    requestEmailChange: async (req, res) => {
      const { newEmail, currentPassword } = getContractBody<"requestEmailChange">(req);
      const pending = await account.requestEmailChange(
        getAuthenticatedUserId(req),
        newEmail,
        currentPassword,
      );
      res.status(HTTP_ACCEPTED).json(pending);
    },

    confirmEmailChange: async (req, res) => {
      const { newEmail, code } = getContractBody<"confirmEmailChange">(req);
      const user = await account.confirmEmailChange(getAuthenticatedUserId(req), newEmail, code);
      res.json(toUserResponse(user));
    },

    deleteAccount: async (req, res) => {
      const { password } = getContractBody<"deleteAccount">(req);
      await account.deleteAccount(getAuthenticatedUserId(req), password);
      client.clear(req, res);
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
