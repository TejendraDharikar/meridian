import type { CookieOptions, Request, Response } from "express";
import type { Session } from "../services/session.js";

// Names match the securitySchemes in packages/contract/openapi.yaml.
export const ACCESS_TOKEN_COOKIE = "meridian_access";
export const REFRESH_TOKEN_COOKIE = "meridian_refresh";
export const VERIFICATION_TICKET_COOKIE = "meridian_ticket";
// The refresh token and the ticket are only sent to the auth endpoints.
export const REFRESH_TOKEN_COOKIE_PATH = "/v1/auth";
const TICKET_COOKIE_PATH = "/v1/auth";
const MS_PER_SECOND = 1000;

export interface SessionCookieConfig {
  /** True in production so cookies never travel over plain HTTP. */
  secure: boolean;
  accessTokenTtlSeconds: number;
}

function baseOptions(config: SessionCookieConfig): CookieOptions {
  return { httpOnly: true, secure: config.secure };
}

/** Writes both session cookies. Lax on the access token so top-level navigation keeps you signed in. */
export function setSessionCookies(
  res: Response,
  session: Session,
  config: SessionCookieConfig,
): void {
  res.cookie(ACCESS_TOKEN_COOKIE, session.accessToken, {
    ...baseOptions(config),
    sameSite: "lax",
    path: "/",
    maxAge: config.accessTokenTtlSeconds * MS_PER_SECOND,
  });
  res.cookie(REFRESH_TOKEN_COOKIE, session.refreshToken, {
    ...baseOptions(config),
    sameSite: "strict",
    path: REFRESH_TOKEN_COOKIE_PATH,
    expires: session.refreshTokenExpiresAt,
  });
}

export function clearSessionCookies(res: Response, config: SessionCookieConfig): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE, { ...baseOptions(config), sameSite: "lax", path: "/" });
  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    ...baseOptions(config),
    sameSite: "strict",
    path: REFRESH_TOKEN_COOKIE_PATH,
  });
}

/** Stores the single-use ticket from a verified code until the user chooses a password. */
export function setTicketCookie(
  res: Response,
  ticket: string,
  config: SessionCookieConfig & { ticketTtlMs: number },
): void {
  res.cookie(VERIFICATION_TICKET_COOKIE, ticket, {
    ...baseOptions(config),
    sameSite: "strict",
    path: TICKET_COOKIE_PATH,
    maxAge: config.ticketTtlMs,
  });
}

export function clearTicketCookie(res: Response, config: SessionCookieConfig): void {
  res.clearCookie(VERIFICATION_TICKET_COOKIE, {
    ...baseOptions(config),
    sameSite: "strict",
    path: TICKET_COOKIE_PATH,
  });
}

function readCookie(req: Request, name: string): string | undefined {
  const cookies: unknown = req.cookies;
  if (typeof cookies !== "object" || cookies === null || !(name in cookies)) return undefined;
  const value: unknown = Reflect.get(cookies, name);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function readAccessToken(req: Request): string | undefined {
  return readCookie(req, ACCESS_TOKEN_COOKIE);
}

export function readRefreshToken(req: Request): string | undefined {
  return readCookie(req, REFRESH_TOKEN_COOKIE);
}

export function readTicket(req: Request): string | undefined {
  return readCookie(req, VERIFICATION_TICKET_COOKIE);
}
