import { Router, type RequestHandler } from "express";
import type { AuthController } from "../controllers/auth.controller.js";

export interface AuthRateLimiters {
  /** Shared by every endpoint that takes a password or a code: per IP, then per account. */
  credentials: RequestHandler[];
  refresh: RequestHandler;
}

export function createAuthRouter(controller: AuthController, limiters: AuthRateLimiters): Router {
  const router = Router();
  const { credentials, refresh } = limiters;
  router.post("/v1/auth/register", credentials, controller.register);
  router.post("/v1/auth/verify-email", credentials, controller.verifyEmail);
  router.post("/v1/auth/complete-registration", credentials, controller.completeRegistration);
  router.post("/v1/auth/verify-email/resend", credentials, controller.resendVerificationCode);
  router.post("/v1/auth/login", credentials, controller.login);
  router.post("/v1/auth/refresh", refresh, controller.refresh);
  router.post("/v1/auth/logout", controller.logout);
  router.post("/v1/auth/password-reset/request", credentials, controller.requestPasswordReset);
  router.post("/v1/auth/password-reset/verify", credentials, controller.verifyPasswordResetCode);
  router.post("/v1/auth/password-reset/confirm", credentials, controller.confirmPasswordReset);
  return router;
}
