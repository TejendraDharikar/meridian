import { pino } from "pino";
import { createApp } from "../../src/app.js";
import { createServices } from "../../src/composition.js";
import type { PrismaClient } from "../../src/db/prisma-client.js";
import { Argon2PasswordHasher } from "../../src/lib/password-hasher.js";
import { FakeClock } from "./fakes/fake-clock.js";
import { RecordingEmailSender } from "./fakes/recording-email-sender.js";

export { REFRESH_REUSE_GRACE_MS as GRACE_MS } from "../../src/composition.js";
const ACCESS_TOKEN_TTL_SECONDS = 900;

/**
 * The real app and real services on the test Postgres container (same wiring as the server),
 * with a controllable clock and an email sender that records codes instead of sending them.
 */
export function createIntegrationApp(prisma: PrismaClient) {
  const clock = new FakeClock(new Date());
  const email = new RecordingEmailSender();
  const logger = pino({ level: "silent" });
  const services = createServices({
    prisma,
    emailSender: email,
    passwords: new Argon2PasswordHasher(),
    clock,
    logger,
    config: {
      accessTokenSecret: "integration-test-secret-at-least-32-chars",
      accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenTtlDays: 30,
      codeHashSecret: "integration-code-secret-at-least-32-chars",
    },
  });
  const app = createApp({
    logger,
    corsAllowedOrigins: ["http://localhost:3000"],
    validateResponses: true,
    trustProxy: "loopback",
    cookies: { secure: false, accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS },
    rateLimits: {
      credentials: { windowMs: 60_000, limit: 1_000 },
      account: { windowMs: 60_000, limit: 1_000 },
      refresh: { windowMs: 60_000, limit: 1_000 },
    },
    services,
  });
  return { app, clock, email, services };
}
