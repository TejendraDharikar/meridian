import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { Request, RequestHandler, Response } from "express";
import { ForbiddenError } from "../errors/app-errors.js";

/**
 * Headers the web app's proxy adds to every /v1 request it forwards. Keep the names in step with
 * apps/web/src/proxy.ts.
 */
export const ORIGIN_SECRET_HEADER = "x-meridian-origin-secret";
export const CLIENT_IP_HEADER = "x-meridian-client-ip";

/** Where the guard leaves the client IP for later middleware (the rate limiters). */
const CLIENT_IP_LOCAL = "clientIp";

/** Constant-time comparison; hashing first makes both sides the same length. */
function matchesSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * With a secret set, only requests forwarded by the web app may reach /v1: anyone calling the
 * API's own public address directly gets 403. Those requests also carry the browser's real IP,
 * which the API can trust only because the secret proves where it came from. Without a secret
 * (local development and tests) every request passes and the socket's IP is used.
 */
export function createOriginGuard(secret: string | undefined): RequestHandler {
  return (req, res, next) => {
    if (secret === undefined) {
      next();
      return;
    }
    const given = req.get(ORIGIN_SECRET_HEADER);
    if (given === undefined || !matchesSecret(given, secret)) {
      next(new ForbiddenError("This API only accepts requests through the Meridian web app"));
      return;
    }
    const clientIp = req.get(CLIENT_IP_HEADER);
    if (clientIp !== undefined && isIP(clientIp) !== 0) {
      res.locals[CLIENT_IP_LOCAL] = clientIp;
    }
    next();
  };
}

/** The browser's IP: as forwarded by the web app when the guard verified it, otherwise the socket's. */
export function getClientIp(req: Request, res: Response): string {
  const forwarded: unknown = res.locals[CLIENT_IP_LOCAL];
  return typeof forwarded === "string" ? forwarded : (req.ip ?? "");
}
