/**
 * The API's sign-in rate limit policy, as named in its `RateLimit` header. Keep in step with
 * `RATE_LIMIT_POLICY.credentials` in apps/api/src/middleware/rate-limit.ts.
 */
const CREDENTIALS_POLICY = "credentials";
const RATE_LIMIT_HEADER = "RateLimit";

export interface AuthAttempts {
  /** Sign-in requests left in the current window. */
  remaining: number;
  /** Seconds until the window resets, as of the response. */
  resetSeconds: number;
}

/**
 * Reads `"credentials"; r=3; t=540` (IETF draft-8 format). Returns undefined for any other
 * policy or a malformed value, so an unexpected header never shows a wrong number.
 */
export function parseAuthAttempts(header: string | null): AuthAttempts | undefined {
  if (!header) return undefined;
  const [name, ...params] = header.split(";").map((part) => part.trim());
  if (name !== `"${CREDENTIALS_POLICY}"`) return undefined;
  const values = new Map<string, string>();
  for (const param of params) {
    const [key, value] = param.split("=");
    if (key && value !== undefined) values.set(key, value);
  }
  const remaining = Number(values.get("r"));
  const resetSeconds = Number(values.get("t"));
  if (!Number.isInteger(remaining) || !Number.isInteger(resetSeconds)) return undefined;
  return { remaining, resetSeconds };
}

/** The latest sign-in attempts the API reported, for `useSyncExternalStore`. */
export interface AuthAttemptsStore {
  get: () => AuthAttempts | undefined;
  subscribe: (listener: () => void) => () => void;
  /** Records the header of an API response; responses without the policy change nothing. */
  recordResponse: (response: Response) => void;
}

export function createAuthAttemptsStore(): AuthAttemptsStore {
  let latest: AuthAttempts | undefined;
  const listeners = new Set<() => void>();

  return {
    get: () => latest,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    recordResponse: (response) => {
      const attempts = parseAuthAttempts(response.headers.get(RATE_LIMIT_HEADER));
      if (!attempts) return;
      latest = attempts;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}
