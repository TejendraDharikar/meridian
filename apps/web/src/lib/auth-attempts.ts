/**
 * The API's sign-in rate limit policies, as named in its `RateLimit` header: one counts per IP,
 * one per account (ADR 0026). Keep in step with `RATE_LIMIT_POLICY` in
 * apps/api/src/middleware/rate-limit.ts.
 */
const SIGN_IN_POLICIES: ReadonlySet<string> = new Set(['"credentials"', '"account"']);
const RATE_LIMIT_HEADER = "RateLimit";

export interface AuthAttempts {
  /** Sign-in requests left in the current window. */
  remaining: number;
  /** Seconds until the window resets, as of the response. */
  resetSeconds: number;
}

/** Reads one `"credentials"; r=3; t=540` item, or undefined for another policy or bad values. */
function parsePolicy(item: string): AuthAttempts | undefined {
  const [name, ...params] = item.split(";").map((part) => part.trim());
  if (name === undefined || !SIGN_IN_POLICIES.has(name)) return undefined;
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

/**
 * Reads the sign-in policies from a header such as `"credentials"; r=40; t=540, "account"; r=3;
 * t=300` (IETF draft-8 format) and returns the one closest to running out. Undefined when no
 * sign-in policy is readable, so an unexpected header never shows a wrong number.
 */
export function parseAuthAttempts(header: string | null): AuthAttempts | undefined {
  if (!header) return undefined;
  const policies = header
    .split(",")
    .map(parsePolicy)
    .filter((attempts) => attempts !== undefined);
  return policies.reduce<AuthAttempts | undefined>(
    (closest, attempts) =>
      closest === undefined || attempts.remaining < closest.remaining ? attempts : closest,
    undefined,
  );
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
