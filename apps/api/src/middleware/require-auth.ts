import type { Request, RequestHandler } from "express";
import { UnauthorizedError } from "../errors/app-errors.js";
import { readBearerToken } from "../http/client-session.js";
import { readAccessToken } from "../http/session-cookies.js";
import type { TokenService } from "../services/token.service.js";

/**
 * Rejects requests without a valid access token and records the user on `req.auth`. The mobile
 * app's bearer token wins over the website's cookie; browsers never send one (ADR 0026).
 */
export function createRequireAuth(tokens: TokenService): RequestHandler {
  return async (req, _res, next) => {
    const token = readBearerToken(req) ?? readAccessToken(req);
    if (!token) throw new UnauthorizedError("Not logged in");
    req.auth = { userId: await tokens.verifyAccessToken(token) };
    next();
  };
}

/** The logged-in user's ID. Only call from routes mounted behind requireAuth. */
export function getAuthenticatedUserId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Not logged in");
  return req.auth.userId;
}
