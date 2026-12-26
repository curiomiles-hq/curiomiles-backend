import { DomainError } from '../errors/domain.error.js';

export const ACTIVITY_CATEGORIES = [
  'Sightseeing',
  'Excursion',
  'Adventure',
  'Experience',
  'Culture',
  'Food',
  'Nightlife',
  'Theme Park',
  'Trek',
  'Wildlife',
  'Wellness',
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

/** Duration options stored in minutes: Half Day (4 Hrs) and Full Day (8 Hrs). */
export const ACTIVITY_DURATIONS = [240, 480] as const;
export type ActivityDurationMinutes = (typeof ACTIVITY_DURATIONS)[number];

export interface ActivityProps {
  id: string;
  name: string;
  destination: string;
  category: ActivityCategory;
  startLocation: string;
  endLocation: string;
  durationMinutes: number;
  description: string;
  photos: string[];
}

export type ActivityInput = Omit<ActivityProps, 'id'>;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeActivityInput(input: ActivityInput): ActivityInput {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 120) {
    throw new DomainError(
      'Activity name must be between 2 and 120 characters.',
      'ACTIVITY_NAME_INVALID',
    );
  }

  const destination = typeof input.destination === 'string' ? input.destination.trim() : '';
  if (destination.length < 1 || destination.length > 80) {
    throw new DomainError(
      'Destination is required (max 80 characters).',
      'ACTIVITY_DESTINATION_INVALID',
    );
  }

  if (!ACTIVITY_CATEGORIES.includes(input.category)) {
    throw new DomainError('Choose a valid activity category.', 'ACTIVITY_CATEGORY_INVALID');
  }

  const startLocation = typeof input.startLocation === 'string' ? input.startLocation.trim() : '';
  if (startLocation.length < 1 || startLocation.length > 120) {
    throw new DomainError(
      'Start location is required (max 120 characters).',
      'ACTIVITY_START_LOCATION_INVALID',
    );
  }

  const endLocation = typeof input.endLocation === 'string' ? input.endLocation.trim() : '';
  if (endLocation.length < 1 || endLocation.length > 120) {
    throw new DomainError(
      'End location is required (max 120 characters).',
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
    destination,
    category: input.category,
    startLocation,
    endLocation,
    durationMinutes: input.durationMinutes,
    description,
    photos,
  };
}

export class Activity {
  private constructor(private readonly props: ActivityProps) {}

  static create(input: ActivityInput, id: string): Activity {
    if (!id.trim()) {
      throw new DomainError('Activity id is required.', 'ACTIVITY_ID_INVALID');
    }
    return new Activity({ ...normalizeActivityInput(input), id });
  }

  static update(existing: ActivityProps, input: ActivityInput): Activity {
    return new Activity({ ...normalizeActivityInput(input), id: existing.id });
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
