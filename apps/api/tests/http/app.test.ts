import request from "supertest";
import { describe, expect, it } from "vitest";
import { REQUEST_ID_HEADER } from "../../src/middleware/request-logger.js";
import { createTestApp, TEST_ALLOWED_ORIGIN } from "../support/create-test-app.js";

describe("request IDs", () => {
  it("generates a request ID when the caller sends none", async () => {
    const response = await request(createTestApp()).get("/healthz");

    expect(response.headers[REQUEST_ID_HEADER]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("echoes a safe incoming request ID", async () => {
    const response = await request(createTestApp())
      .get("/healthz")
      .set(REQUEST_ID_HEADER, "abc-123");

    expect(response.headers[REQUEST_ID_HEADER]).toBe("abc-123");
  });

  it("replaces an unsafe incoming request ID", async () => {
    const response = await request(createTestApp())
      .get("/healthz")
      .set(REQUEST_ID_HEADER, "bad id with spaces");

    expect(response.headers[REQUEST_ID_HEADER]).not.toBe("bad id with spaces");
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("CORS", () => {
  it("allows an origin on the allow-list", async () => {
    const response = await request(createTestApp())
      .get("/healthz")
      .set("Origin", TEST_ALLOWED_ORIGIN);

    expect(response.headers["access-control-allow-origin"]).toBe(TEST_ALLOWED_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("does not allow an origin missing from the allow-list", async () => {
    const response = await request(createTestApp())
      .get("/healthz")
      .set("Origin", "https://evil.example");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("security headers", () => {
  it("sets helmet headers and hides the framework", async () => {
    const response = await request(createTestApp()).get("/healthz");

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("problem details errors", () => {
  it("returns 400 problem JSON for a malformed JSON body", async () => {
    const response = await request(createTestApp())
      .post("/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({ title: "Bad Request", status: 400 });
  });

  it("returns 401 problem JSON for a protected route without a session", async () => {
    const response = await request(createTestApp()).get("/v1/activities?date=2026-11-28");

    expect(response.status).toBe(401);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({ title: "Unauthorized", status: 401 });
  });
});
