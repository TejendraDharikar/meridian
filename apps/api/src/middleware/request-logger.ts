import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Logger } from "pino";
import { pinoHttp, type HttpLogger } from "pino-http";

export const REQUEST_ID_HEADER = "x-request-id";

// Accept a caller's request ID only if it is short and safe to echo into logs and headers.
const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

// Health probes run every few seconds; logging them would drown out real traffic.
const UNLOGGED_PATHS = new Set(["/healthz", "/readyz"]);

function isSafeRequestId(value: string | string[] | undefined): value is string {
  return typeof value === "string" && SAFE_REQUEST_ID_PATTERN.test(value);
}

function isHealthProbe(req: IncomingMessage): boolean {
  return req.url !== undefined && UNLOGGED_PATHS.has(req.url);
}

/**
 * Logs each request and attaches `req.log`, a child logger carrying the request ID.
 * Handlers must log through `req.log` so every line can be traced to its request.
 */
export function createRequestLogger(logger: Logger): HttpLogger {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incomingId = req.headers[REQUEST_ID_HEADER];
      const requestId = isSafeRequestId(incomingId) ? incomingId : randomUUID();
      res.setHeader(REQUEST_ID_HEADER, requestId);
      return requestId;
    },
    autoLogging: { ignore: isHealthProbe },
  });
}
