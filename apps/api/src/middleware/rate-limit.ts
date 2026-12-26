import type { Request, RequestHandler, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { TooManyRequestsError } from "../errors/app-errors.js";
import { normalizeEmail } from "../services/email-rules.js";
import { getClientIp } from "./origin-guard.js";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/**
 * Policy names in the `RateLimit` response header. The web app reads the remaining sign-in
 * attempts from the "credentials" and "account" policies, so keep the names in step with
 * apps/web/src/lib/auth-attempts.ts.
 */
export const RATE_LIMIT_POLICY = {
  credentials: "credentials",
  account: "account",
  refresh: "refresh",
} as const;
type RateLimitPolicyName = (typeof RATE_LIMIT_POLICY)[keyof typeof RATE_LIMIT_POLICY];

export interface RateLimitConfig {
  windowMs: number;
  /** Max requests per window per client IP, or per account for the account limiter. */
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

type KeyOf = (req: Request, res: Response) => string;

/**
 * Limiter that reports 429 as problem details with Retry-After, and the attempts left in a
 * `RateLimit: "<policy>"; r=<remaining>; t=<seconds>` header on every response it counts.
 * Counts live in memory, which is correct for a single API instance (see ADR 0003).
 */
function createLimiter(
  { windowMs, limit }: RateLimitConfig,
  policyName: RateLimitPolicyName,
  keyOf: KeyOf,
  skip: (req: Request) => boolean = () => false,
): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    identifier: policyName,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: keyOf,
    skip,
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

/** Per-IP limiter for the sign-in and refresh endpoints. */
export function createRateLimiter(
  config: RateLimitConfig,
  policyName: RateLimitPolicyName,
): RequestHandler {
  // The browser's IP, not the proxy's; ipKeyGenerator groups IPv6 addresses by subnet so one
  // client cannot dodge the limit by rotating addresses within its own block.
  return createLimiter(config, policyName, (req, res) => ipKeyGenerator(getClientIp(req, res)));
}

/**
 * Whose attempts a request counts against: the email in the body (sign-in, sign-up, codes), or
 * the signed-in user (account changes). Undefined when neither is known, as in the password step
 * that only carries a ticket.
 */
export function accountKeyOf(req: Request): string | undefined {
  const body: unknown = req.body;
  if (typeof body === "object" && body !== null) {
    const email: unknown = Reflect.get(body, "email");
    if (typeof email === "string" && email.trim() !== "") return `email:${normalizeEmail(email)}`;
  }
  return req.auth ? `user:${req.auth.userId}` : undefined;
}

/**
 * Per-account limiter (ADR 0026). It stops guessing at one account from many addresses, which
 * lets the per-IP limit stay high enough for many phones behind one mobile network's IP.
 */
export function createAccountRateLimiter(config: RateLimitConfig): RequestHandler {
  return createLimiter(
    config,
    RATE_LIMIT_POLICY.account,
    (req) => accountKeyOf(req) ?? "",
    (req) => accountKeyOf(req) === undefined,
  );
}
