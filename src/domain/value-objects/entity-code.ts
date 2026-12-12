import { DomainError } from '../errors/domain.error.js';

const CODE_PATTERN = /^[A-Z][A-Z0-9_-]{1,29}$/;

/**
 * Human-friendly unique code for departments, designations, roles, and groups.
 * Normalizes whitespace to hyphens and uppercases the value.
 */
export class EntityCode {
  private constructor(public readonly value: string) {}

  static create(raw: string): EntityCode {
    const normalized = raw.trim().toUpperCase().replace(/\s+/g, '-');

    if (!CODE_PATTERN.test(normalized)) {
      throw new DomainError(
        'Code must be 2–30 characters, start with a letter, and use only letters, numbers, underscores, or hyphens.',
        'INVALID_CODE',
      );
    }

    return new EntityCode(normalized);
  }

  equals(other: EntityCode): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
