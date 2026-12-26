import request from "supertest";
import { describe, expect, it } from "vitest";
import { CLIENT_IP_HEADER, ORIGIN_SECRET_HEADER } from "../../src/middleware/origin-guard.js";
import { createTestApp } from "../support/create-test-app.js";

const SECRET = "origin-secret-for-tests-at-least-32-chars";
const LOGIN = { email: "nobody@example.com", password: "a-long-enough-password" };

function login(app: ReturnType<typeof createTestApp>, headers: Record<string, string> = {}) {
  return request(app).post("/v1/auth/login").set(headers).send(LOGIN);
}

describe("origin guard", () => {
  it("turns away /v1 requests without the right secret, as problem details", async () => {
    const app = createTestApp({ originSecret: SECRET });

    const missing = await request(app).get("/v1/me").expect(403);
    await request(app).get("/v1/me").set(ORIGIN_SECRET_HEADER, "wrong").expect(403);

    expect(missing.body).toMatchObject({ status: 403, title: "Forbidden" });
    expect(missing.headers["content-type"]).toContain("application/problem+json");
  });

  it("lets the web app's requests through to the normal checks", async () => {
    const app = createTestApp({ originSecret: SECRET });

    // 401 comes from the login check, so the guard let the request in.
    await request(app).get("/v1/me").set(ORIGIN_SECRET_HEADER, SECRET).expect(401);
  });

  it("keeps health checks open for the host's probes", async () => {
    const app = createTestApp({ originSecret: SECRET });

    await request(app).get("/healthz").expect(200);
    await request(app).get("/readyz").expect(200);
  });

  it("lets everything through when no secret is configured, as in development", async () => {
    await request(createTestApp()).get("/v1/me").expect(401);
  });

  it("rate-limits each browser by the IP the web app forwarded", async () => {
    const app = createTestApp({
      originSecret: SECRET,
      rateLimits: {
        credentials: { windowMs: 60_000, limit: 2 },
        account: { windowMs: 60_000, limit: 100 },
        refresh: { windowMs: 60_000, limit: 100 },
      },
    });
    const from = (ip: string) => ({ [ORIGIN_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: ip });

    await login(app, from("203.0.113.7")).expect(401);
    await login(app, from("203.0.113.7")).expect(401);
    await login(app, from("203.0.113.7")).expect(429);

    // Another browser behind the same proxy is not blocked by the first one's attempts.
    await login(app, from("198.51.100.9")).expect(401);
  });

  it("ignores a forwarded IP that is not an IP address", async () => {
    const app = createTestApp({
      originSecret: SECRET,
      rateLimits: {
        credentials: { windowMs: 60_000, limit: 1 },
        account: { windowMs: 60_000, limit: 100 },
        refresh: { windowMs: 60_000, limit: 100 },
      },
    });
    const junk = (value: string) => ({ [ORIGIN_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: value });

    // Both fall back to the socket's IP, so they share one counter.
    await login(app, junk("not-an-ip")).expect(401);
    await login(app, junk("also-not-an-ip")).expect(429);
  });
});
