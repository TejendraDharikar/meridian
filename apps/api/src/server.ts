import { createApp } from "./app.js";
import { createServices } from "./composition.js";
import { parseEnv, type Env } from "./config/env.js";
import { createPrismaClient } from "./db/prisma-client.js";
import { createEmailSender } from "./email/create-email-sender.js";
import { systemClock } from "./lib/clock.js";
import { Argon2PasswordHasher } from "./lib/password-hasher.js";
import { createLogger } from "./logger.js";
import { AUTH_RATE_LIMIT_WINDOW_MS } from "./middleware/rate-limit.js";
import { registerGracefulShutdown } from "./shutdown.js";

const EXIT_CODE_INVALID_CONFIG = 1;

function loadEnvOrExit(): Env {
  try {
    return parseEnv(process.env);
  } catch (error) {
    // The logger depends on validated config, so report config errors on stderr directly.
    console.error(error instanceof Error ? error.message : error);
    process.exit(EXIT_CODE_INVALID_CONFIG);
  }
}

// Composition root: the only place concrete infrastructure is chosen.
const env = loadEnvOrExit();
const logger = createLogger(env.LOG_LEVEL);
const prisma = createPrismaClient(env.DATABASE_URL, {
  tls: env.DATABASE_TLS,
  caCert: env.DATABASE_CA_CERT,
});

const app = createApp({
  logger,
  corsAllowedOrigins: env.CORS_ALLOWED_ORIGINS,
  validateResponses: env.NODE_ENV !== "production",
  trustProxy: env.TRUST_PROXY,
  originSecret: env.ORIGIN_SECRET,
  rateLimits: {
    credentials: { windowMs: AUTH_RATE_LIMIT_WINDOW_MS, limit: env.AUTH_CREDENTIALS_RATE_LIMIT },
    account: { windowMs: AUTH_RATE_LIMIT_WINDOW_MS, limit: env.AUTH_ACCOUNT_RATE_LIMIT },
    refresh: { windowMs: AUTH_RATE_LIMIT_WINDOW_MS, limit: env.AUTH_REFRESH_RATE_LIMIT },
  },
  cookies: {
    secure: env.NODE_ENV === "production",
    accessTokenTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
  },
  services: createServices({
    prisma,
    emailSender: createEmailSender(env),
    passwords: new Argon2PasswordHasher(),
    clock: systemClock,
    logger,
    config: {
      accessTokenSecret: env.ACCESS_TOKEN_SECRET,
      accessTokenTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
      codeHashSecret: env.CODE_HASH_SECRET,
      emailLogoUrl: env.EMAIL_LOGO_URL,
    },
  }),
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, "API listening");
});

registerGracefulShutdown({
  server,
  logger,
  timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  releaseResources: () => prisma.$disconnect(),
});
