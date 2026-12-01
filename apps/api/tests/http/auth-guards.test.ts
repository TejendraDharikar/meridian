import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../support/create-test-app.js";

const LOGIN = { email: "nobody@meridian.test", password: "wrong-password" };

describe("requireAuth", () => {
  it("rejects a forged access token cookie", async () => {
    const response = await request(createTestApp())
      .get("/v1/me")
      .set("Cookie", "meridian_access=not.a.real.token");

    expect(response.status).toBe(401);
  });
});

describe("auth rate limiting", () => {
  const rateLimits = {
    credentials: { windowMs: 60_000, limit: 2 },
    refresh: { windowMs: 60_000, limit: 2 },
  };

  it("returns 429 problem JSON with Retry-After once the limit is reached", async () => {
    const app = createTestApp({ rateLimits });

    await request(app).post("/v1/auth/login").send(LOGIN).expect(401);
    await request(app).post("/v1/auth/login").send(LOGIN).expect(401);
    const blocked = await request(app).post("/v1/auth/login").send(LOGIN);

    expect(blocked.status).toBe(429);
    expect(blocked.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    expect(blocked.body).toMatchObject({
      title: "Too Many Requests",
      status: 429,
      detail: "Too many attempts. Try again in 1 minute.",
    });
  });

  it("reports the attempts left under the credentials policy on every response", async () => {
    const app = createTestApp({ rateLimits });

    const first = await request(app).post("/v1/auth/login").send(LOGIN).expect(401);

    expect(first.headers.ratelimit).toMatch(/^"credentials"; r=1; t=\d+$/);
  });

  it("counts each client IP separately behind the trusted proxy", async () => {
    const app = createTestApp({ rateLimits });
    const fromIp = (ip: string) =>
      request(app).post("/v1/auth/login").set("X-Forwarded-For", ip).send(LOGIN);

    await fromIp("203.0.113.1").expect(401);
    await fromIp("203.0.113.1").expect(401);
    await fromIp("203.0.113.1").expect(429);

    await fromIp("203.0.113.2").expect(401);
  });

  it("does not limit logout", async () => {
    const app = createTestApp({ rateLimits });

    for (let attempt = 0; attempt < 4; attempt++) {
      await request(app).post("/v1/auth/logout").expect(204);
    }
  });
});
