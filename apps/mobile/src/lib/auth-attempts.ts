// Copied from apps/web/src/lib/auth-attempts.ts (the parsing part). Keep the two in step with
// `RATE_LIMIT_POLICY` in apps/api/src/middleware/rate-limit.ts; share them on a third copy.

/** The API's sign-in policies in its `RateLimit` header: per IP and per account (ADR 0026). */
const SIGN_IN_POLICIES: ReadonlySet<string> = new Set(['"credentials"', '"account"']);
export const RATE_LIMIT_HEADER = "RateLimit";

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
 * t=300` and returns the one closest to running out. Undefined when none is readable, so an
 * unexpected header never shows a wrong number.
 */
export function parseAuthAttempts(header: string | null): AuthAttempts | undefined {
  if (!header) return undefined;
  return header
    .split(",")
    .map(parsePolicy)
    .filter((attempts) => attempts !== undefined)
    .reduce<AuthAttempts | undefined>(
      (closest, attempts) =>
        closest === undefined || attempts.remaining < closest.remaining ? attempts : closest,
      undefined,
    );
}
