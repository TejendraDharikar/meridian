import { type RequestHandler, Router } from "express";
import type { AccountController } from "../controllers/account.controller.js";

/**
 * Account changes need a logged-in user and the current password, and share the sign-in rate
 * limit, so they cannot be used to guess a password either.
 */
export function createAccountRouter(
  controller: AccountController,
  credentials: RequestHandler[],
): Router {
  const router = Router();
  router.post("/v1/me/password", credentials, controller.changePassword);
  router.post("/v1/me/email", credentials, controller.requestEmailChange);
  router.post("/v1/me/email/verify", credentials, controller.confirmEmailChange);
  router.delete("/v1/me", credentials, controller.deleteAccount);
  return router;
}
