import { ValidationError } from '../errors/application.error.js';
import type {
  DestinationReference,
  DestinationReferencePort,
} from '../ports/destination-reference.port.js';

export function normalizeDestinationId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : null;
}

export async function resolveDestinationReferenceMap(
  port: DestinationReferencePort,
  ids: Array<unknown>,
): Promise<Map<string, DestinationReference>> {
  const normalized = Array.from(
    new Set(
      ids
        .map((value) => normalizeDestinationId(value))
        .filter((value): value is string => value !== null),
    ),
  );
  if (normalized.length === 0) return new Map();
  const references = await port.findByIds(normalized);
  return new Map(references.map((reference) => [reference.id, reference]));
}

export function requireResolvedDestination(
  references: Map<string, DestinationReference>,
  rawId: unknown,
  errorCode: string,
  errorMessage: string,
): DestinationReference | null {
  const id = normalizeDestinationId(rawId);
  if (!id) return null;
  const reference = references.get(id);
  if (!reference) {
    throw new ValidationError(errorMessage, errorCode);
  }
  return reference;
}
