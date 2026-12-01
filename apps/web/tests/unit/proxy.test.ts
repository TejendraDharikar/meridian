// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLIENT_IP_HEADER, clientIpOf, ORIGIN_SECRET_HEADER, proxy } from "@/proxy";

const SECRET = "origin-secret-for-tests-at-least-32-chars";

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Next marks request headers it will forward as `x-middleware-request-<name>`. */
function forwardedHeader(response: Response, name: string): string | null {
  return response.headers.get(`x-middleware-request-${name}`);
}

describe("clientIpOf", () => {
  it("prefers the host's x-real-ip, then the last x-forwarded-for entry", () => {
    expect(clientIpOf(new Headers({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIpOf(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe(
      "203.0.113.7",
    );
    expect(clientIpOf(new Headers())).toBeUndefined();
  });
});

describe("proxy", () => {
  it("forwards /v1 calls to the API address read at request time", () => {
    vi.stubEnv("API_INTERNAL_URL", "https://api.example");

    const response = proxy(new NextRequest("https://meridian.example/v1/plans?limit=5"));

    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://api.example/v1/plans?limit=5",
    );
  });

  it("adds the secret and the client IP, replacing any the browser sent", () => {
    vi.stubEnv("API_INTERNAL_URL", "https://api.example");
    vi.stubEnv("ORIGIN_SECRET", SECRET);
    const request = new NextRequest("https://meridian.example/v1/me", {
      headers: {
        [ORIGIN_SECRET_HEADER]: "guessed",
        [CLIENT_IP_HEADER]: "6.6.6.6",
        "x-real-ip": "203.0.113.7",
      },
    });

    const response = proxy(request);

    expect(forwardedHeader(response, ORIGIN_SECRET_HEADER)).toBe(SECRET);
    expect(forwardedHeader(response, CLIENT_IP_HEADER)).toBe("203.0.113.7");
  });

  it("drops browser-sent copies even when no secret is configured", () => {
    vi.stubEnv("API_INTERNAL_URL", "https://api.example");
    const request = new NextRequest("https://meridian.example/v1/me", {
      headers: { [ORIGIN_SECRET_HEADER]: "guessed", [CLIENT_IP_HEADER]: "6.6.6.6" },
    });

    const response = proxy(request);

    expect(forwardedHeader(response, ORIGIN_SECRET_HEADER)).toBeNull();
    expect(forwardedHeader(response, CLIENT_IP_HEADER)).toBeNull();
    expect(response.headers.get("x-middleware-override-headers")).not.toContain(
      ORIGIN_SECRET_HEADER,
    );
  });
});
