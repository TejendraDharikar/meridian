import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../support/create-test-app.js";

describe("GET /healthz", () => {
  it("returns 200 with status ok", async () => {
    const response = await request(createTestApp()).get("/healthz");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("GET /readyz", () => {
  it("returns 200 when the database answers", async () => {
    const response = await request(createTestApp()).get("/readyz");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns 503 problem JSON when the database is down", async () => {
    const app = createTestApp({
      healthRepository: { pingDatabase: () => Promise.reject(new Error("ECONNREFUSED")) },
    });

    const response = await request(app).get("/readyz");

    expect(response.status).toBe(503);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(response.body).toEqual({
      type: "about:blank",
      title: "Service Unavailable",
      status: 503,
      detail: "Database is not reachable",
      instance: "/readyz",
    });
  });
});
