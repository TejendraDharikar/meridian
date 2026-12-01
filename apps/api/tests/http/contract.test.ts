import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../support/create-test-app.js";

describe("contract enforcement", () => {
  it("rejects unknown query parameters with 400 and field errors", async () => {
    const response = await request(createTestApp()).get("/healthz?debug=true");

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({
      title: "Bad Request",
      status: 400,
      errors: [{ path: expect.stringContaining("debug") as string }],
    });
  });

  it("rejects a request missing a required query parameter", async () => {
    const response = await request(createTestApp()).get("/v1/activities");

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      errors: [{ path: expect.stringContaining("date") as string }],
    });
  });

  it("rejects an invalid request body before any handler runs", async () => {
    const response = await request(createTestApp())
      .post("/v1/auth/register")
      .send({ email: "not-an-email", password: "short", displayName: "" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      errors: expect.arrayContaining([
        { path: expect.stringContaining("email") as string, message: expect.any(String) as string },
        {
          path: expect.stringContaining("password") as string,
          message: expect.any(String) as string,
        },
        {
          path: expect.stringContaining("displayName") as string,
          message: expect.any(String) as string,
        },
      ]) as unknown[],
    });
  });

  it("rejects unexpected body properties", async () => {
    const response = await request(createTestApp())
      .post("/v1/auth/login")
      .send({ email: "a@b.test", password: "x", isAdmin: true });

    expect(response.status).toBe(400);
  });

  it("returns 405 for a method the contract does not define", async () => {
    const response = await request(createTestApp()).delete("/healthz");

    expect(response.status).toBe(405);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
  });

  it("returns 404 problem JSON for a path outside the contract", async () => {
    const response = await request(createTestApp()).get("/v1/not-in-contract");

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
  });
});
