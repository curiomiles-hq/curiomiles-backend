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
