import type { paths } from "@meridian/contract";
import createFetchClient from "openapi-fetch";
import createQueryHooks from "openapi-react-query";
import { createAuthAttemptsStore } from "./auth-attempts";

const HTTP_UNAUTHORIZED = 401;
const AUTH_PATH_PREFIX = "/v1/auth/";
const REFRESH_PATH = "/v1/auth/refresh";

type Fetch = (request: Request) => Promise<Response>;

interface ApiClientOptions {
  /** Empty string in the browser (same origin); an absolute URL in tests. */
  baseUrl: string;
  /** Called once a session cannot be refreshed, so the app can send the user to log in. */
  onSessionExpired: () => void;
  /** Lets tests supply a fake fetch. Defaults to the global fetch. */
  fetch?: Fetch;
}

function isAuthEndpoint(url: string): boolean {
  return new URL(url, "http://placeholder").pathname.startsWith(AUTH_PATH_PREFIX);
}

/**
 * Wraps fetch so an expired access token is refreshed once and the request retried.
 * Concurrent 401s share one refresh call, because the server rotates the token on every refresh.
 */
function createFetchWithRefresh({ baseUrl, onSessionExpired, fetch }: ApiClientOptions): Fetch {
  const send: Fetch = fetch ?? ((request) => globalThis.fetch(request));
  let refreshInFlight: Promise<boolean> | undefined;

  const refreshSession = (): Promise<boolean> => {
    refreshInFlight ??= send(
      new Request(`${baseUrl}${REFRESH_PATH}`, { method: "POST", credentials: "include" }),
    )
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = undefined;
      });
    return refreshInFlight;
  };

  return async (request) => {
    const retry = request.clone();
    const response = await send(request);
    if (response.status !== HTTP_UNAUTHORIZED || isAuthEndpoint(request.url)) return response;

    if (!(await refreshSession())) {
      onSessionExpired();
      return response;
    }
    return send(retry);
  };
}

/**
 * Typed client for the Meridian API, generated from the OpenAPI contract.
 * `fetchClient` is for plain calls; `queryHooks` wraps it in TanStack Query hooks.
 * Cookies are always sent because auth uses httpOnly cookies.
 */
export function createApiClient(options: ApiClientOptions) {
  const fetchClient = createFetchClient<paths>({
    baseUrl: options.baseUrl,
    credentials: "include",
    fetch: createFetchWithRefresh(options),
  });
  const authAttempts = createAuthAttemptsStore();
  fetchClient.use({
    onResponse: ({ response }) => {
      authAttempts.recordResponse(response);
    },
  });
  return { fetchClient, queryHooks: createQueryHooks(fetchClient), authAttempts };
}

export type ApiClient = ReturnType<typeof createApiClient>;
