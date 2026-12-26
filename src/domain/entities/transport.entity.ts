import { DomainError } from '../errors/domain.error.js';

export const TRANSPORT_KINDS = ['Group Vehicle', 'Car', 'Bike'] as const;
export type TransportKind = (typeof TRANSPORT_KINDS)[number];

export const TRANSPORT_DRIVEN_BY = ['Driver', 'Self'] as const;
export type TransportDrivenBy = (typeof TRANSPORT_DRIVEN_BY)[number];

export interface TransportProps {
  id: string;
  name: string;
  kind: TransportKind;
  drivenBy: TransportDrivenBy;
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

  if (!TRANSPORT_KINDS.includes(input.kind)) {
    throw new DomainError('Kind must be Group Vehicle, Car, or Bike.', 'TRANSPORT_KIND_INVALID');
  }

  if (!TRANSPORT_DRIVEN_BY.includes(input.drivenBy)) {
    throw new DomainError('Driven by must be Driver or Self.', 'TRANSPORT_DRIVEN_BY_INVALID');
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
    kind: input.kind,
    drivenBy: input.drivenBy,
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
