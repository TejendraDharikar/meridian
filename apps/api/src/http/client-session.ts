import type { Request, Response } from "express";
import { UnauthorizedError } from "../errors/app-errors.js";
import type { Session } from "../services/session.js";
import { TICKET_TTL_MS } from "../services/verification-code.service.js";
import type { Schemas } from "./contract-types.js";
import {
  clearSessionCookies,
  clearTicketCookie,
  readRefreshToken as readRefreshTokenCookie,
  readTicket as readTicketCookie,
  type SessionCookieConfig,
  setSessionCookies,
  setTicketCookie,
} from "./session-cookies.js";

/**
 * The header the mobile app sends to get its session in the body instead of cookies (ADR 0026).
 * Keep in step with the `MeridianClient` parameter in packages/contract/openapi.yaml.
 */
export const CLIENT_HEADER = "x-meridian-client";
export const MOBILE_CLIENT = "mobile";

const HTTP_NO_CONTENT = 204;
const BEARER_PATTERN = /^Bearer (\S+)$/i;

export function isMobileClient(req: Request): boolean {
  return req.get(CLIENT_HEADER) === MOBILE_CLIENT;
}

/**
 * The access token from `Authorization: Bearer <token>`, or undefined when there is no such
 * header. A header in any other shape is a 401, so a broken client fails loudly.
 */
export function readBearerToken(req: Request): string | undefined {
  const header = req.get("authorization");
  if (header === undefined) return undefined;
  const token = BEARER_PATTERN.exec(header.trim())?.[1];
  if (!token) throw new UnauthorizedError("The Authorization header must be 'Bearer <token>'");
  return token;
}

export function toSessionResponse(session: Session): Schemas["Session"] {
  return {
    accessToken: session.accessToken,
    accessTokenExpiresAt: session.accessTokenExpiresAt.toISOString(),
    refreshToken: session.refreshToken,
    refreshTokenExpiresAt: session.refreshTokenExpiresAt.toISOString(),
  };
}

/** A string field of the body. The contract validator has already checked the body's shape. */
function readBodyString(req: Request, field: string): string | undefined {
  const body: unknown = req.body;
  if (typeof body !== "object" || body === null) return undefined;
  const value: unknown = Reflect.get(body, field);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Sends and reads sessions and tickets the way the caller needs them: httpOnly cookies for the
 * website, the response and request body for the mobile app. Tokens never go in the body for the
 * website, so page scripts can never read them.
 */
export interface ClientSession {
  /** Answers a successful sign-in with the user, plus the session as cookies or in the body. */
  sendSignedIn: (req: Request, res: Response, user: Schemas["User"], session: Session) => void;
  /** Answers a verified code with the ticket for the password step. */
  sendTicket: (req: Request, res: Response, ticket: string) => void;
  readTicket: (req: Request) => string | undefined;
  readRefreshToken: (req: Request) => string | undefined;
  /** Answers a refresh with the rotated session. */
  sendRefreshed: (req: Request, res: Response, session: Session) => void;
  /** Removes the website's session cookies. The app deletes its own tokens. */
  clear: (req: Request, res: Response) => void;
}

export function createClientSession(cookies: SessionCookieConfig): ClientSession {
  return {
    sendSignedIn: (req, res, user, session) => {
      if (isMobileClient(req)) {
        res.json({ ...user, session: toSessionResponse(session) });
        return;
      }
      clearTicketCookie(res, cookies);
      setSessionCookies(res, session, cookies);
      res.json(user);
    },

    sendTicket: (req, res, ticket) => {
      if (isMobileClient(req)) {
        res.json({ ticket });
        return;
      }
      setTicketCookie(res, ticket, { ...cookies, ticketTtlMs: TICKET_TTL_MS });
      res.status(HTTP_NO_CONTENT).end();
    },

    readTicket: (req) =>
      isMobileClient(req) ? readBodyString(req, "ticket") : readTicketCookie(req),

    readRefreshToken: (req) =>
      isMobileClient(req) ? readBodyString(req, "refreshToken") : readRefreshTokenCookie(req),

    sendRefreshed: (req, res, session) => {
      if (isMobileClient(req)) {
        res.json(toSessionResponse(session));
        return;
      }
      setSessionCookies(res, session, cookies);
      res.status(HTTP_NO_CONTENT).end();
    },

    clear: (req, res) => {
      if (!isMobileClient(req)) clearSessionCookies(res, cookies);
    },
  };
}
