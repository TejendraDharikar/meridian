import { pino, type Logger } from "pino";
import { createApp, type AppDependencies } from "../../src/app.js";
import type { HealthRepository } from "../../src/repositories/health.repository.js";
import { HealthService } from "../../src/services/health.service.js";
import { createAuthFixture } from "./auth-fixture.js";

export const TEST_ALLOWED_ORIGIN = "http://localhost:3000";

const GENEROUS_RATE_LIMITS = {
  credentials: { windowMs: 60_000, limit: 1_000 },
  account: { windowMs: 60_000, limit: 1_000 },
  refresh: { windowMs: 60_000, limit: 1_000 },
};

const healthyRepository: HealthRepository = { pingDatabase: () => Promise.resolve() };

interface TestAppOptions {
  logger?: Logger;
  healthRepository?: HealthRepository;
  rateLimits?: AppDependencies["rateLimits"];
  originSecret?: string;
}

/** App instance with in-memory fakes and silenced logs, for Supertest. No database needed. */
export function createTestApp(options: TestAppOptions = {}) {
  const fixture = createAuthFixture();
  const app = createApp({
    logger: options.logger ?? pino({ level: "silent" }),
    corsAllowedOrigins: [TEST_ALLOWED_ORIGIN],
    validateResponses: true,
    trustProxy: "loopback",
    cookies: { secure: false, accessTokenTtlSeconds: 900 },
    rateLimits: options.rateLimits ?? GENEROUS_RATE_LIMITS,
    originSecret: options.originSecret,
    services: {
      ...fixture,
      health: new HealthService(options.healthRepository ?? healthyRepository),
    },
  });
  return Object.assign(app, { fixture });
}
