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

describe("auth rate limiting per IP", () => {
  const rateLimits = {
    credentials: { windowMs: 60_000, limit: 2 },
    account: { windowMs: 60_000, limit: 100 },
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

    expect(first.headers.ratelimit).toMatch(/^"credentials"; r=1; t=\d+, "account"; r=99; t=\d+$/);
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

describe("auth rate limiting per account", () => {
  const rateLimits = {
    credentials: { windowMs: 60_000, limit: 100 },
    account: { windowMs: 60_000, limit: 2 },
    refresh: { windowMs: 60_000, limit: 100 },
  };
  const loginFrom = (app: ReturnType<typeof createTestApp>, ip: string, email = LOGIN.email) =>
    request(app)
      .post("/v1/auth/login")
      .set("X-Forwarded-For", ip)
      .send({ ...LOGIN, email });

  it("blocks guessing at one account from many IPs", async () => {
    const app = createTestApp({ rateLimits });

    await loginFrom(app, "203.0.113.1").expect(401);
    await loginFrom(app, "203.0.113.2").expect(401);
    const blocked = await loginFrom(app, "203.0.113.3");

    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ detail: "Too many attempts. Try again in 1 minute." });
  });

  it("counts an email the same whatever its case", async () => {
    const app = createTestApp({ rateLimits });

    await loginFrom(app, "203.0.113.1", "Nobody@Meridian.test").expect(401);
    await loginFrom(app, "203.0.113.2", "nobody@meridian.test").expect(401);
    await loginFrom(app, "203.0.113.3", "NOBODY@MERIDIAN.TEST").expect(429);
  });

  it("does not block other accounts on the same IP", async () => {
    const app = createTestApp({ rateLimits });

    await loginFrom(app, "203.0.113.1").expect(401);
    await loginFrom(app, "203.0.113.1").expect(401);
    await loginFrom(app, "203.0.113.1").expect(429);

    await loginFrom(app, "203.0.113.1", "someone-else@meridian.test").expect(401);
  });

  it("leaves requests that name no account to the per-IP limit", async () => {
    const app = createTestApp({ rateLimits });

    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await request(app)
        .post("/v1/auth/complete-registration")
        .send({ password: "a-long-enough-password" });
      expect(response.status).toBe(401);
      expect(response.headers.ratelimit).not.toContain('"account"');
    }
  });
});
