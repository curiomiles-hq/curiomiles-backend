import { DomainError } from '../errors/domain.error.js';

const MIN_SLUG_LENGTH = 2;
const MAX_SLUG_LENGTH = 100;

/**
 * URL-safe identifier. Normalizes accents, whitespace, and punctuation so the
 * same display name always produces the same slug.
 */
export class Slug {
  private constructor(public readonly value: string) {}

  static create(raw: string): Slug {
    const normalized = raw
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');

    if (normalized.length < MIN_SLUG_LENGTH || normalized.length > MAX_SLUG_LENGTH) {
      throw new DomainError(
        `Slug must be between ${MIN_SLUG_LENGTH} and ${MAX_SLUG_LENGTH} characters after normalization.`,
        'INVALID_SLUG',
      );
    }

    return new Slug(normalized);
  }

  equals(other: Slug): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
