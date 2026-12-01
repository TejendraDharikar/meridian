import { Writable } from "node:stream";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createLogger } from "../../src/logger.js";
import { ORIGIN_SECRET_HEADER } from "../../src/middleware/origin-guard.js";
import { createTestApp } from "../support/create-test-app.js";

function createCapturingLogger() {
  const lines: string[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { logger: createLogger("info", destination), lines };
}

describe("request logging", () => {
  it("tags log lines with the request ID and redacts credentials", async () => {
    const { logger, lines } = createCapturingLogger();
    const app = createTestApp({ logger });

    await request(app)
      .get("/v1/not-in-contract")
      .set("x-request-id", "trace-me")
      .set("Cookie", "refresh_token=super-secret")
      .set("Authorization", "Bearer also-secret")
      .set(ORIGIN_SECRET_HEADER, "origin-secret-value");

    const output = lines.join("");
    expect(output).toContain('"id":"trace-me"');
    expect(output).not.toContain("super-secret");
    expect(output).not.toContain("also-secret");
    expect(output).not.toContain("origin-secret-value");
  });

  it("does not log health probes", async () => {
    const { logger, lines } = createCapturingLogger();
    const app = createTestApp({ logger });

    await request(app).get("/healthz");

    expect(lines).toHaveLength(0);
  });
});
