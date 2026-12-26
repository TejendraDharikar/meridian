import type { paths } from "@meridian/contract";
import createFetchClient from "openapi-fetch";
import { sessionSchema, type SessionKeeper } from "./session";

const HTTP_UNAUTHORIZED = 401;
/** Longer than any normal answer, even on a slow mobile network or a waking server. */
export const REQUEST_TIMEOUT_MS = 20_000;
const AUTH_PATH_PREFIX = "/v1/auth/";
const REFRESH_PATH = "/v1/auth/refresh";

/** Asks the API for sessions and tickets in the body instead of cookies (ADR 0026). */
export const MOBILE_CLIENT_HEADERS = { "X-Meridian-Client": "mobile" } as const;

type Fetch = (request: Request) => Promise<Response>;

/**
 * A request with no answer in time. A TypeError, like fetch's own network failure, so screens
 * treat it as "could not reach Meridian" and queries retry it.
 */
export class RequestTimeoutError extends TypeError {
  constructor() {
    super("Meridian did not answer in time.");
  }
}

/**
 * Gives up on a request that gets no answer. A network that silently drops packets would
 * otherwise leave a spinner running for good. The request itself is not cancelled; its late
 * answer is ignored.
 */
export function withTimeout(send: Fetch, timeoutMs: number): Fetch {
  return (request) =>
    new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new RequestTimeoutError());
      }, timeoutMs);
      send(request)
        .then(resolve, reject)
        .finally(() => {
          clearTimeout(timer);
        });
    });
}

/**
 * How a refresh ended. Only "refused" (the server's 401) ends the session. "failed" keeps it: the
 * phone is offline, the server is down or busy (429), and signing out then would throw away a
 * session that still works.
 */
type RefreshOutcome = "refreshed" | "refused" | "failed";

interface ApiClientOptions {
  /** The website; its /v1 proxy forwards to the API (ADR 0026). */
  webUrl: string;
  session: SessionKeeper;
  /** Called once the server refuses the refresh token, after the session is deleted. */
  onSignedOut: () => void;
  /** Lets tests supply a fake fetch. Defaults to the global fetch. */
  fetch?: Fetch;
}

function isAuthEndpoint(url: string): boolean {
  return new URL(url).pathname.startsWith(AUTH_PATH_PREFIX);
}

function withAccessToken(request: Request, accessToken: string | undefined): Request {
  if (accessToken) request.headers.set("Authorization", `Bearer ${accessToken}`);
  return request;
}

/**
 * Wraps fetch so every request carries the access token, and an expired one is refreshed once and
 * the request retried. Concurrent 401s share one refresh, because the server rotates the refresh
 * token each time and would treat a second use as theft.
 */
function createFetchWithRefresh({ webUrl, session, onSignedOut, fetch }: ApiClientOptions): Fetch {
  const send = withTimeout(fetch ?? ((request) => globalThis.fetch(request)), REQUEST_TIMEOUT_MS);
  let refreshInFlight: Promise<RefreshOutcome> | undefined;

  const requestRefresh = async (refreshToken: string): Promise<RefreshOutcome> => {
    let response: Response;
    try {
      response = await send(
        new Request(`${webUrl}${REFRESH_PATH}`, {
          method: "POST",
          headers: { ...MOBILE_CLIENT_HEADERS, "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        }),
      );
    } catch {
      return "failed";
    }
    if (response.status === HTTP_UNAUTHORIZED) return "refused";
    if (!response.ok) return "failed";
    const parsed = sessionSchema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) return "failed";
    await session.save(parsed.data);
    return "refreshed";
  };

  const refreshSession = (refreshToken: string): Promise<RefreshOutcome> => {
    refreshInFlight ??= requestRefresh(refreshToken).finally(() => {
      refreshInFlight = undefined;
    });
    return refreshInFlight;
  };

  return async (request) => {
    const retry = request.clone();
    const usedToken = session.current()?.accessToken;
    const response = await send(withAccessToken(request, usedToken));
    if (response.status !== HTTP_UNAUTHORIZED || isAuthEndpoint(request.url)) return response;

    const current = session.current();
    if (!current) return response;
    // Another request refreshed while this one was on its way: retry with the new token.
    if (current.accessToken !== usedToken) return send(withAccessToken(retry, current.accessToken));

    const outcome = await refreshSession(current.refreshToken);
    if (outcome === "refused") {
      await session.clear();
      onSignedOut();
    }
    if (outcome !== "refreshed") return response;
    return send(withAccessToken(retry, session.current()?.accessToken));
  };
}

/** Typed client for the Meridian API, generated from the OpenAPI contract. */
export function createApiClient(options: ApiClientOptions) {
  return createFetchClient<paths>({
    baseUrl: options.webUrl,
    headers: MOBILE_CLIENT_HEADERS,
    fetch: createFetchWithRefresh(options),
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;
