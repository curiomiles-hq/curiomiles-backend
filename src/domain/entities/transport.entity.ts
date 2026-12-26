import { DomainError } from '../errors/domain.error.js';

export interface TransportProps {
  id: string;
  name: string;
  kindId: string;
  drivenById: string;
  capacity: number;
  description: string;
  photoUrl: string;
}

export type TransportInput = Omit<TransportProps, 'id'>;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeTransportInput(input: TransportInput): TransportInput {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 120) {
    throw new DomainError(
      'Transport name must be between 2 and 120 characters.',
      'TRANSPORT_NAME_INVALID',
    );
  }

  const kindId = typeof input.kindId === 'string' ? input.kindId.trim() : '';
  if (kindId.length < 1 || kindId.length > 100) {
    throw new DomainError('Choose a valid transport kind.', 'TRANSPORT_KIND_INVALID');
  }

  const drivenById = typeof input.drivenById === 'string' ? input.drivenById.trim() : '';
  if (drivenById.length < 1 || drivenById.length > 100) {
    throw new DomainError('Choose a valid driven by option.', 'TRANSPORT_DRIVEN_BY_INVALID');
  }

  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 1000) {
    throw new DomainError(
      'Capacity must be a whole number between 1 and 1000.',
      'TRANSPORT_CAPACITY_INVALID',
    );
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length > 1000) {
    throw new DomainError(
      'Description must be 1000 characters or fewer.',
      'TRANSPORT_DESCRIPTION_INVALID',
    );
  }

  const photoUrl = typeof input.photoUrl === 'string' ? input.photoUrl.trim() : '';
  if (photoUrl.length > 500 || (photoUrl.length > 0 && !isHttpUrl(photoUrl))) {
    throw new DomainError('Photo must be a valid http(s) URL.', 'TRANSPORT_PHOTO_INVALID');
  }

  return {
    name,
    kindId,
    drivenById,
    capacity: input.capacity,
    description,
    photoUrl,
  };
}

export class Transport {
  private constructor(private readonly props: TransportProps) {}

  static create(input: TransportInput, id: string): Transport {
    if (!id.trim()) {
      throw new DomainError('Transport id is required.', 'TRANSPORT_ID_INVALID');
    }
    return new Transport({ ...normalizeTransportInput(input), id });
  }

  static update(existing: TransportProps, input: TransportInput): Transport {
    return new Transport({ ...normalizeTransportInput(input), id: existing.id });
  }

  static restore(props: TransportProps): Transport {
    return new Transport({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): TransportProps {
    return { ...this.props };
  }
}
