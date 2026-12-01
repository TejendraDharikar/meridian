import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api-client";

const BASE_URL = "http://api.test";
const USER = {
  id: "0194f0c2-0000-7000-8000-000000000001",
  email: "asha@example.com",
  displayName: "Asha",
  timeZone: "Asia/Kathmandu",
  currency: "NPR",
  createdAt: "2026-11-28T00:00:00.000Z",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": status >= 400 ? "application/problem+json" : "application/json" },
  });
}

const UNAUTHORIZED = () =>
  jsonResponse({ type: "about:blank", title: "Unauthorized", status: 401 }, 401);

/**
 * Fake server: `/v1/me` answers 401 until a refresh succeeds, then 200.
 * Records every request path so tests can count refresh calls.
 */
function createFakeServer({ refreshSucceeds }: { refreshSucceeds: boolean }) {
  const paths: string[] = [];
  let isRefreshed = false;
  const fetch = async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname;
    paths.push(path);
    await Promise.resolve(); // let concurrent requests interleave like real network calls
    if (path === "/v1/auth/refresh") {
      isRefreshed = refreshSucceeds;
      return refreshSucceeds ? new Response(null, { status: 204 }) : UNAUTHORIZED();
    }
    if (path === "/v1/auth/login") return UNAUTHORIZED();
    return isRefreshed ? jsonResponse(USER) : UNAUTHORIZED();
  };
  return { fetch, paths };
}

describe("createApiClient", () => {
  it("calls contract paths with typed query parameters and sends cookies", async () => {
    const requests: Request[] = [];
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired: vi.fn(),
      fetch: (request) => {
        requests.push(request);
        return Promise.resolve(jsonResponse({ items: [], nextCursor: null }));
      },
    });

    const { data } = await fetchClient.GET("/v1/activities", {
      params: { query: { date: "2026-11-28" } },
    });

    expect(data).toEqual({ items: [], nextCursor: null });
    expect(requests[0]?.url).toBe(`${BASE_URL}/v1/activities?date=2026-11-28`);
    expect(requests[0]?.credentials).toBe("include");
  });

  it("refreshes an expired session once and retries the request", async () => {
    const server = createFakeServer({ refreshSucceeds: true });
    const onSessionExpired = vi.fn();
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired,
      fetch: server.fetch,
    });

    const { data } = await fetchClient.GET("/v1/me");

    expect(data).toEqual(USER);
    expect(server.paths).toEqual(["/v1/me", "/v1/auth/refresh", "/v1/me"]);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("shares one refresh between concurrent 401s, because refresh rotates the token", async () => {
    const server = createFakeServer({ refreshSucceeds: true });
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired: vi.fn(),
      fetch: server.fetch,
    });

    const results = await Promise.all([fetchClient.GET("/v1/me"), fetchClient.GET("/v1/me")]);

    expect(results.map((result) => result.data)).toEqual([USER, USER]);
    expect(server.paths.filter((path) => path === "/v1/auth/refresh")).toHaveLength(1);
  });

  it("reports an expired session when refresh fails, and returns the 401", async () => {
    const server = createFakeServer({ refreshSucceeds: false });
    const onSessionExpired = vi.fn();
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired,
      fetch: server.fetch,
    });

    const { error } = await fetchClient.GET("/v1/me");

    expect(error).toMatchObject({ status: 401 });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it("never refreshes for auth endpoints, so a wrong password is just a 401", async () => {
    const server = createFakeServer({ refreshSucceeds: true });
    const onSessionExpired = vi.fn();
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired,
      fetch: server.fetch,
    });

    const { error } = await fetchClient.POST("/v1/auth/login", {
      body: { email: "asha@example.com", password: "wrong" },
    });

    expect(error).toMatchObject({ status: 401 });
    expect(server.paths).toEqual(["/v1/auth/login"]);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it("refuses at compile time a call that breaks the contract", async () => {
    const { fetchClient } = createApiClient({
      baseUrl: BASE_URL,
      onSessionExpired: vi.fn(),
      fetch: () => Promise.resolve(jsonResponse({ items: [], nextCursor: null })),
    });

    // @ts-expect-error -- the contract requires the `date` query parameter
    await fetchClient.GET("/v1/activities", { params: { query: {} } });
  });
});
