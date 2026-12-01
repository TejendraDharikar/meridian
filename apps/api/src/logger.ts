import { pino, type DestinationStream, type Logger } from "pino";
import type { LogLevel } from "./config/env.js";
import { ORIGIN_SECRET_HEADER } from "./middleware/origin-guard.js";

const REDACTED = "[REDACTED]";

// Auth uses cookies, so request/response logs must never contain tokens, and the web app's
// origin secret rides on every proxied request.
const SENSITIVE_LOG_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  `req.headers["${ORIGIN_SECRET_HEADER}"]`,
  'res.headers["set-cookie"]',
];

/**
 * Creates the root structured JSON logger. Request-scoped children come from the request logger.
 * `destination` exists so tests can capture output; production writes to stdout.
 */
export function createLogger(level: LogLevel, destination?: DestinationStream): Logger {
  const options = { level, redact: { paths: SENSITIVE_LOG_PATHS, censor: REDACTED } };
  return destination ? pino(options, destination) : pino(options);
}
