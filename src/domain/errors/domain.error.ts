/**
 * Base class for errors that represent broken business rules.
 * Domain errors are transport-agnostic: the presentation layer decides
 * which HTTP status code each code maps to.
 */
export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
