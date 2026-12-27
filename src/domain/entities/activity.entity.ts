import { DomainError } from '../errors/domain.error.js';

/** Duration options stored in minutes: Half Day (4 Hrs) and Full Day (8 Hrs). */
export const ACTIVITY_DURATIONS = [240, 480] as const;
export type ActivityDurationMinutes = (typeof ACTIVITY_DURATIONS)[number];

export interface ActivityProps {
  id: string;
  name: string;
  destinationId: string | null;
  destination: string;
  categoryId: string;
  startLocationId: string | null;
  startLocation: string;
  endLocationId: string | null;
  endLocation: string;
  durationMinutes: number;
  description: string;
  photos: string[];
}

export type ActivityInput = Omit<
  ActivityProps,
  'id' | 'destinationId' | 'startLocationId' | 'endLocationId'
> & {
  destinationId?: string | null;
  startLocationId?: string | null;
  endLocationId?: string | null;
};

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeOptionalId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length > 100) {
    throw new DomainError('Destination reference is invalid.', 'ACTIVITY_DESTINATION_INVALID');
  }
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeActivityInput(input: ActivityInput): Omit<ActivityProps, 'id'> {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 120) {
    throw new DomainError(
      'Activity name must be between 2 and 120 characters.',
      'ACTIVITY_NAME_INVALID',
    );
  }

  const destination = typeof input.destination === 'string' ? input.destination.trim() : '';
  if (destination.length < 1 || destination.length > 160) {
    throw new DomainError(
      'Destination is required (max 160 characters).',
      'ACTIVITY_DESTINATION_INVALID',
    );
  }

  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  if (categoryId.length < 1 || categoryId.length > 100) {
    throw new DomainError('Choose a valid activity category.', 'ACTIVITY_CATEGORY_INVALID');
  }

  const startLocation = typeof input.startLocation === 'string' ? input.startLocation.trim() : '';
  if (startLocation.length < 1 || startLocation.length > 160) {
    throw new DomainError(
      'Start location is required (max 160 characters).',
      'ACTIVITY_START_LOCATION_INVALID',
    );
  }

  const endLocation = typeof input.endLocation === 'string' ? input.endLocation.trim() : '';
  if (endLocation.length < 1 || endLocation.length > 160) {
    throw new DomainError(
      'End location is required (max 160 characters).',
      'ACTIVITY_END_LOCATION_INVALID',
    );
  }

  if (
    !Number.isInteger(input.durationMinutes) ||
    !ACTIVITY_DURATIONS.includes(input.durationMinutes as ActivityDurationMinutes)
  ) {
    throw new DomainError(
      'Duration must be 240 minutes (Half Day) or 480 minutes (Full Day).',
      'ACTIVITY_DURATION_INVALID',
    );
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length > 1000) {
    throw new DomainError(
      'Description must be 1000 characters or fewer.',
      'ACTIVITY_DESCRIPTION_INVALID',
    );
  }

  if (!Array.isArray(input.photos)) {
    throw new DomainError('Photos must be a list.', 'ACTIVITY_PHOTOS_INVALID');
  }
  if (input.photos.length > 20) {
    throw new DomainError('An activity can have at most 20 photos.', 'ACTIVITY_PHOTOS_INVALID');
  }
  const photos = input.photos.map((rawPhoto) => {
    const url = typeof rawPhoto === 'string' ? rawPhoto.trim() : '';
    if (url.length < 1 || url.length > 500 || !isHttpUrl(url)) {
      throw new DomainError('Each photo needs a valid http(s) URL.', 'ACTIVITY_PHOTO_INVALID');
    }
    return url;
  });

  return {
    name,
    destinationId: normalizeOptionalId(input.destinationId),
    destination,
    categoryId,
    startLocationId: normalizeOptionalId(input.startLocationId),
    startLocation,
    endLocationId: normalizeOptionalId(input.endLocationId),
    endLocation,
    durationMinutes: input.durationMinutes,
    description,
    photos,
  };
}

export class Activity {
  private constructor(private readonly props: ActivityProps) {}

  static create(input: ActivityInput): Activity {
    return new Activity({ ...normalizeActivityInput(input), id: '' });
  }

  static update(existing: ActivityProps, input: ActivityInput): Activity {
    return new Activity({
      ...normalizeActivityInput({
        ...input,
        destinationId:
          input.destinationId === undefined ? existing.destinationId : input.destinationId,
        startLocationId:
          input.startLocationId === undefined ? existing.startLocationId : input.startLocationId,
        endLocationId:
          input.endLocationId === undefined ? existing.endLocationId : input.endLocationId,
      }),
      id: existing.id,
    });
  }

  static restore(props: ActivityProps): Activity {
    return new Activity({ ...props, photos: [...props.photos] });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): ActivityProps {
    return { ...this.props, photos: [...this.props.photos] };
  }
}
