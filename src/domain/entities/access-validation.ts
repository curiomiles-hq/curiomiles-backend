import { DomainError } from '../errors/domain.error.js';

export const ACCESS_STATUSES = ['active', 'inactive'] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

export const INTERNAL_USER_STATUSES = ['active', 'inactive', 'suspended'] as const;
export type InternalUserStatus = (typeof INTERNAL_USER_STATUSES)[number];

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_REFERENCE_LIST = 50;

export function normalizeAccessName(raw: string, label: string): string {
  const name = raw.trim();
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
    throw new DomainError(
      `${label} name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
      'INVALID_ACCESS_NAME',
    );
  }
  return name;
}

export function normalizeAccessDescription(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  const description = raw.trim();
  if (description.length === 0) {
    return null;
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    throw new DomainError(
      `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
      'INVALID_DESCRIPTION',
    );
  }

  return description;
}

export function parseAccessStatus(raw: string): AccessStatus {
  if (!ACCESS_STATUSES.includes(raw as AccessStatus)) {
    throw new DomainError(
      `Status must be one of: ${ACCESS_STATUSES.join(', ')}.`,
      'INVALID_ACCESS_STATUS',
    );
  }
  return raw as AccessStatus;
}

export function parseInternalUserStatus(raw: string): InternalUserStatus {
  if (!INTERNAL_USER_STATUSES.includes(raw as InternalUserStatus)) {
    throw new DomainError(
      `Internal user status must be one of: ${INTERNAL_USER_STATUSES.join(', ')}.`,
      'INVALID_INTERNAL_USER_STATUS',
    );
  }
  return raw as InternalUserStatus;
}

export function normalizeReferenceId(
  raw: string,
  label: string,
  code = 'INVALID_REFERENCE_ID',
): string {
  const value = raw.trim();
  if (value.length === 0) {
    throw new DomainError(`${label} id must not be empty.`, code);
  }
  return value;
}

export function normalizeReferenceIdList(
  raw: readonly string[],
  label: string,
  code = 'INVALID_REFERENCE_LIST',
): string[] {
  if (raw.length > MAX_REFERENCE_LIST) {
    throw new DomainError(`At most ${MAX_REFERENCE_LIST} ${label}s may be assigned.`, code);
  }

  const values = raw.map((value) => {
    const normalized = value.trim();
    if (normalized.length === 0) {
      throw new DomainError(`${label} ids must not be empty.`, code);
    }
    return normalized;
  });

  return [...new Set(values)];
}

export function validateTimestamps(createdAt: Date, updatedAt: Date): void {
  if (
    !(createdAt instanceof Date) ||
    Number.isNaN(createdAt.getTime()) ||
    !(updatedAt instanceof Date) ||
    Number.isNaN(updatedAt.getTime())
  ) {
    throw new DomainError('Timestamps are invalid.', 'INVALID_TIMESTAMPS');
  }
}
