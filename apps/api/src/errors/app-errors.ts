/**
 * Errors that services throw on purpose. The error middleware turns each into a problem-details
 * response, so controllers never format errors themselves.
 */
export abstract class AppError extends Error {
  abstract readonly status: number;
  abstract readonly title: string;
  /** RFC 7807 problem type. `about:blank` means the HTTP status says it all. */
  readonly type: string = "about:blank";

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** One invalid input field, shown next to that field in forms. */
export interface FieldError {
  /** Location of the value, for example `/body/timeZone`. */
  path: string;
  message: string;
}

/** Input is well-formed per the contract but breaks a business rule. */
export class ValidationError extends AppError {
  readonly status = 400;
  readonly title = "Bad Request";

  constructor(
    message: string,
    readonly fieldErrors: FieldError[] = [],
  ) {
    super(message);
  }
}

/** Missing, invalid or expired credentials. Messages stay generic so they reveal nothing. */
export class UnauthorizedError extends AppError {
  readonly status = 401;
  readonly title = "Unauthorized";
}

/** The caller may not use this endpoint at all, whoever they are. */
export class ForbiddenError extends AppError {
  readonly status = 403;
  readonly title = "Forbidden";
}

/** The resource does not exist, or belongs to another user (we never reveal which). */
export class NotFoundError extends AppError {
  readonly status = 404;
  readonly title = "Not Found";
}

/** The request conflicts with existing data, such as a duplicate email. */
export class ConflictError extends AppError {
  readonly status = 409;
  readonly title = "Conflict";
}

export class TooManyRequestsError extends AppError {
  readonly status = 429;
  readonly title = "Too Many Requests";

  constructor(
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super(message);
  }
}

/** A dependency such as the database cannot be reached. */
export class DependencyUnavailableError extends AppError {
  readonly status = 503;
  readonly title = "Service Unavailable";
}
