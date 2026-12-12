/**
 * Base class for errors raised by use cases. Kept separate from DomainError
 * so the presentation layer can map each category to its own HTTP semantics.
 */
export class ApplicationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The requested resource does not exist. Maps to HTTP 404. */
export class NotFoundError extends ApplicationError {}

/** The request conflicts with current state (e.g. duplicate email). Maps to HTTP 409. */
export class ConflictError extends ApplicationError {}

/** Input passed transport-level checks but violates an application rule. Maps to HTTP 400. */
export class ValidationError extends ApplicationError {}

/** Missing, invalid, or expired credentials. Maps to HTTP 401. */
export class AuthenticationError extends ApplicationError {}

/** Authenticated but not allowed to perform the action. Maps to HTTP 403. */
export class ForbiddenError extends ApplicationError {}

/** A required configuration or dependency is missing. Maps to HTTP 503. */
export class ServiceUnavailableError extends ApplicationError {}
