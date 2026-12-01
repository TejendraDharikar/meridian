import { type NextRequest, NextResponse } from "next/server";
import { parseServerEnv } from "./config/server-env";

/**
 * Headers the API's origin guard checks. Keep the names in step with
 * apps/api/src/middleware/origin-guard.ts.
 */
export const ORIGIN_SECRET_HEADER = "x-meridian-origin-secret";
export const CLIENT_IP_HEADER = "x-meridian-client-ip";

/**
 * The browser's IP as this server's own host reported it. Vercel sets `x-real-ip` and overwrites
 * `x-forwarded-for` so browsers cannot fake them. Of `x-forwarded-for`, the last entry is the one
 * the nearest proxy saw, so a value a browser sent itself is never chosen.
 */
export function clientIpOf(headers: Headers): string | undefined {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return forwarded === "" ? undefined : forwarded;
}

/**
 * Forwards same-origin `/v1/*` calls to the API, so cookies stay first-party (ADR 0003). It also
 * adds the shared secret and the browser's IP, after dropping any copies the browser sent, so the
 * API can trust both (ADR 0012). Runs per request, so the API address is a runtime setting.
 */
export function proxy(request: NextRequest): NextResponse {
  const env = parseServerEnv(process.env);
  const { pathname, search } = request.nextUrl;
  const target = new URL(`${pathname}${search}`, env.API_INTERNAL_URL);

  const headers = new Headers(request.headers);
  headers.delete(ORIGIN_SECRET_HEADER);
  headers.delete(CLIENT_IP_HEADER);
  if (env.ORIGIN_SECRET) headers.set(ORIGIN_SECRET_HEADER, env.ORIGIN_SECRET);
  const clientIp = clientIpOf(request.headers);
  if (clientIp) headers.set(CLIENT_IP_HEADER, clientIp);

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/v1/:path*" };
