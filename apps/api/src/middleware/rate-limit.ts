import type { Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { TooManyRequestsError } from "../errors/app-errors.js";
import { getClientIp } from "./origin-guard.js";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/**
 * Policy names in the `RateLimit` response header. The web app reads the remaining sign-in
 * attempts from the "credentials" policy, so keep the name in step with
 * apps/web/src/lib/auth-attempts.ts.
 */
export const RATE_LIMIT_POLICY = { credentials: "credentials", refresh: "refresh" } as const;
type RateLimitPolicyName = (typeof RATE_LIMIT_POLICY)[keyof typeof RATE_LIMIT_POLICY];

export interface RateLimitConfig {
  windowMs: number;
  /** Max requests per window per client IP. */
  limit: number;
}

/** Window for the auth limits. Login/register limits slow password guessing and mass sign-ups. */
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60_000;

/** express-rate-limit stores its counters on `req.rateLimit`, which Express's types do not declare. */
function readResetTime(req: Request): Date | undefined {
  const info: unknown = Reflect.get(req, "rateLimit");
  if (typeof info !== "object" || info === null) return undefined;
  const resetTime: unknown = Reflect.get(info, "resetTime");
  return resetTime instanceof Date ? resetTime : undefined;
}

/** "Too many attempts. Try again in 12 minutes." Rounded up, so the user never retries too early. */
export function tooManyAttemptsMessage(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

/**
 * Per-IP limiter that reports 429 as problem details with Retry-After, and the attempts left in
 * a `RateLimit: "<policy>"; r=<remaining>; t=<seconds>` header on every response.
 * Counts live in memory, which is correct for a single API instance (see ADR 0003).
 */
export function createRateLimiter(
  { windowMs, limit }: RateLimitConfig,
  policyName: RateLimitPolicyName,
): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    identifier: policyName,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // The browser's IP, not the proxy's; ipKeyGenerator groups IPv6 addresses by subnet so one
    // client cannot dodge the limit by rotating addresses within its own block.
    keyGenerator: (req, res) => ipKeyGenerator(getClientIp(req, res)),
    handler: (req, res, next) => {
      const resetTime = readResetTime(req);
      const retryAfterSeconds = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / MS_PER_SECOND))
        : Math.ceil(windowMs / MS_PER_SECOND);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      next(new TooManyRequestsError(tooManyAttemptsMessage(retryAfterSeconds), retryAfterSeconds));
    },
  });
}
