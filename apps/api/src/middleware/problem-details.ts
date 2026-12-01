import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { AppError, ValidationError } from "../errors/app-errors.js";

const PROBLEM_CONTENT_TYPE = "application/problem+json";
const DEFAULT_PROBLEM_TYPE = "about:blank";
const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const MIN_CLIENT_ERROR_STATUS = 400;
const MAX_CLIENT_ERROR_STATUS = 499;

interface FieldError {
  path: string;
  message: string;
}

/** RFC 7807 problem details body. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: FieldError[];
}

/** Shape of errors raised by Express's body parser and express-openapi-validator. */
interface ClientHttpError {
  status: number;
  message: string;
  errors?: FieldError[];
}

function sendProblem(res: Response, problem: ProblemDetails): void {
  res.status(problem.status).type(PROBLEM_CONTENT_TYPE).json(problem);
}

function titleForStatus(status: number): string {
  return STATUS_CODES[status] ?? "Error";
}

function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === "object" &&
    value !== null &&
    "path" in value &&
    typeof value.path === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

/** Narrows third-party errors that carry a 4xx `status`, keeping only the fields we expose. */
function asClientHttpError(error: unknown): ClientHttpError | undefined {
  if (!(error instanceof Error) || !("status" in error) || typeof error.status !== "number") {
    return undefined;
  }
  const { status } = error;
  if (status < MIN_CLIENT_ERROR_STATUS || status > MAX_CLIENT_ERROR_STATUS) return undefined;

  const rawErrors: unknown = "errors" in error ? error.errors : undefined;
  const errors = Array.isArray(rawErrors)
    ? rawErrors.filter(isFieldError).map(({ path, message }) => ({ path, message }))
    : undefined;
  return { status, message: error.message, ...(errors?.length ? { errors } : {}) };
}

export const notFoundHandler: RequestHandler = (req, res) => {
  sendProblem(res, {
    type: DEFAULT_PROBLEM_TYPE,
    title: titleForStatus(HTTP_NOT_FOUND),
    status: HTTP_NOT_FOUND,
    detail: `No route matches ${req.method} ${req.path}`,
    instance: req.originalUrl,
  });
};

/** The single place errors become HTTP responses. Controllers never format errors themselves. */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    // Expected 4xx outcomes (wrong password, missing cookie) are routine; server-side ones are not.
    if (error.status >= HTTP_INTERNAL_SERVER_ERROR) req.log.warn({ err: error }, error.message);
    else req.log.info({ err: error }, error.message);
    const fieldErrors = error instanceof ValidationError ? error.fieldErrors : [];
    sendProblem(res, {
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.message,
      instance: req.originalUrl,
      ...(fieldErrors.length > 0 ? { errors: fieldErrors } : {}),
    });
    return;
  }

  const clientError = asClientHttpError(error);
  if (clientError) {
    req.log.info({ err: error }, "Rejected request");
    sendProblem(res, {
      type: DEFAULT_PROBLEM_TYPE,
      title: titleForStatus(clientError.status),
      status: clientError.status,
      detail: clientError.message,
      instance: req.originalUrl,
      ...(clientError.errors ? { errors: clientError.errors } : {}),
    });
    return;
  }

  req.log.error({ err: error }, "Unhandled error");
  sendProblem(res, {
    type: DEFAULT_PROBLEM_TYPE,
    title: titleForStatus(HTTP_INTERNAL_SERVER_ERROR),
    status: HTTP_INTERNAL_SERVER_ERROR,
    instance: req.originalUrl,
  });
};
