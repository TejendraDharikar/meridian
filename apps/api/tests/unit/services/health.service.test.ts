import { describe, expect, it } from "vitest";
import { DependencyUnavailableError } from "../../../src/errors/app-errors.js";
import type { HealthRepository } from "../../../src/repositories/health.repository.js";
import { HealthService } from "../../../src/services/health.service.js";

function createFakeRepository(pingDatabase: () => Promise<void>): HealthRepository {
  return { pingDatabase };
}

describe("HealthService.assertReady", () => {
  it("resolves when the database answers", async () => {
    const service = new HealthService(createFakeRepository(() => Promise.resolve()));

    await expect(service.assertReady()).resolves.toBeUndefined();
  });

  it("throws DependencyUnavailableError and keeps the cause when the database fails", async () => {
    const databaseError = new Error("connection refused");
    const service = new HealthService(createFakeRepository(() => Promise.reject(databaseError)));

    const error: unknown = await service.assertReady().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DependencyUnavailableError);
    expect(error).toMatchObject({ status: 503, cause: databaseError });
  });
});
