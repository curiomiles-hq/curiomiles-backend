import { DomainError } from '../errors/domain.error.js';
import { Slug } from '../value-objects/slug.value-object.js';

export type DestinationStatus = 'draft' | 'published' | 'archived';

export const DESTINATION_STATUSES: readonly DestinationStatus[] = [
  'draft',
  'published',
  'archived',
];

export interface DestinationProps {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cityId: string | null;
  countryId: string;
  regionId: string;
  subregionId: string | null;
  lat: number;
  lng: number;
  images: string[];
  tags: string[];
  status: DestinationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateDestinationProps {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;
  cityId?: string | null;
  countryId: string;
  regionId: string;
  subregionId?: string | null;
  lat: number;
  lng: number;
  images?: string[];
  tags?: string[];
  status?: DestinationStatus;
  now?: Date;
}

export type DestinationChanges = Partial<
  Pick<
    DestinationProps,
    | 'name'
    | 'slug'
    | 'description'
    | 'cityId'
    | 'countryId'
    | 'regionId'
    | 'subregionId'
    | 'lat'
    | 'lng'
    | 'images'
    | 'tags'
    | 'status'
  >
>;

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 5_000;
const MAX_IMAGES = 20;
const MAX_IMAGE_URL_LENGTH = 2_048;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 40;

function requireText(value: string, code: string, message: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new DomainError(message, code);
  }
  return trimmed;
}

function normalizeDescription(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    throw new DomainError(
      `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
      'INVALID_DESTINATION_DESCRIPTION',
    );
  }

  return trimmed;
}

function normalizeImages(images: string[]): string[] {
  if (images.length > MAX_IMAGES) {
    throw new DomainError(
      `A destination may have at most ${MAX_IMAGES} images.`,
      'INVALID_DESTINATION_IMAGES',
    );
  }

  return images.map((image) => {
    const trimmed = image.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_IMAGE_URL_LENGTH) {
      throw new DomainError(
        `Image URLs must be between 1 and ${MAX_IMAGE_URL_LENGTH} characters.`,
        'INVALID_DESTINATION_IMAGES',
      );
    }
    return trimmed;
  });
}

function normalizeTags(tags: string[]): string[] {
  if (tags.length > MAX_TAGS) {
    throw new DomainError(
      `A destination may have at most ${MAX_TAGS} tags.`,
      'INVALID_DESTINATION_TAGS',
    );
  }

  const normalized = tags.map((tag) => {
    const trimmed = tag.trim().toLowerCase();
    if (trimmed.length === 0 || trimmed.length > MAX_TAG_LENGTH) {
      throw new DomainError(
        `Tags must be between 1 and ${MAX_TAG_LENGTH} characters.`,
        'INVALID_DESTINATION_TAGS',
      );
    }
    return trimmed;
  });

  return [...new Set(normalized)];
}

function validateCoordinates(lat: number, lng: number): void {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new DomainError(
      'Destination coordinates must be finite with latitude -90..90 and longitude -180..180.',
      'INVALID_COORDINATES',
    );
  }
}

function validateStatus(status: string): asserts status is DestinationStatus {
  if (!DESTINATION_STATUSES.includes(status as DestinationStatus)) {
    throw new DomainError(
      `Destination status must be one of: ${DESTINATION_STATUSES.join(', ')}.`,
      'INVALID_DESTINATION_STATUS',
    );
  }
}

/**
 * App-owned destination aggregate. Destination documents are editable; the
 * geographic reference collections they point to are read-only.
 */
export class Destination {
  private constructor(private readonly props: DestinationProps) {}

  static create(input: CreateDestinationProps): Destination {
    const now = input.now ?? new Date();

    return Destination.build({
      id: input.id,
      name: input.name,
      slug: input.slug ?? input.name,
      description: input.description ?? null,
      cityId: input.cityId ?? null,
      countryId: input.countryId,
      regionId: input.regionId,
      subregionId: input.subregionId ?? null,
      lat: input.lat,
      lng: input.lng,
      images: input.images ?? [],
      tags: input.tags ?? [],
      status: input.status ?? 'draft',
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: DestinationProps): Destination {
    return Destination.build(props);
  }

  private static build(input: DestinationProps): Destination {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Destination id is required.', 'DESTINATION_ID_REQUIRED');
    }

    const name = input.name.trim();
    if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
      throw new DomainError(
        `Destination name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
        'INVALID_DESTINATION_NAME',
      );
    }

    validateCoordinates(input.lat, input.lng);
    validateStatus(input.status);

    if (
      !(input.createdAt instanceof Date) ||
      Number.isNaN(input.createdAt.getTime()) ||
      !(input.updatedAt instanceof Date) ||
      Number.isNaN(input.updatedAt.getTime())
    ) {
      throw new DomainError('Destination timestamps are invalid.', 'INVALID_TIMESTAMPS');
    }

    return new Destination({
      id,
      name,
      slug: Slug.create(input.slug).value,
      description: normalizeDescription(input.description),
      cityId:
        input.cityId === null
          ? null
          : requireText(input.cityId, 'INVALID_DESTINATION_REFS', 'cityId must not be empty.'),
      countryId: requireText(input.countryId, 'INVALID_DESTINATION_REFS', 'countryId is required.'),
      regionId: requireText(input.regionId, 'INVALID_DESTINATION_REFS', 'regionId is required.'),
      subregionId:
        input.subregionId === null
          ? null
          : requireText(
              input.subregionId,
              'INVALID_DESTINATION_REFS',
              'subregionId must not be empty.',
            ),
      lat: input.lat,
      lng: input.lng,
      images: normalizeImages(input.images),
      tags: normalizeTags(input.tags),
      status: input.status,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: DestinationChanges, now = new Date()): Destination {
    return Destination.build({
      ...this.props,
      name: changes.name ?? this.props.name,
      slug: changes.slug ?? this.props.slug,
      description: changes.description !== undefined ? changes.description : this.props.description,
      cityId: changes.cityId !== undefined ? changes.cityId : this.props.cityId,
      countryId: changes.countryId ?? this.props.countryId,
      regionId: changes.regionId ?? this.props.regionId,
      subregionId: changes.subregionId !== undefined ? changes.subregionId : this.props.subregionId,
      lat: changes.lat ?? this.props.lat,
      lng: changes.lng ?? this.props.lng,
      images: changes.images ?? this.props.images,
      tags: changes.tags ?? this.props.tags,
      status: changes.status ?? this.props.status,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get slug(): string {
    return this.props.slug;
  }

  get description(): string | null {
    return this.props.description;
  }

  get cityId(): string | null {
    return this.props.cityId;
  }

  get countryId(): string {
    return this.props.countryId;
  }

  get regionId(): string {
    return this.props.regionId;
  }

  get subregionId(): string | null {
    return this.props.subregionId;
  }

  get lat(): number {
    return this.props.lat;
  }

  get lng(): number {
    return this.props.lng;
  }

  get images(): string[] {
    return [...this.props.images];
  }

  get tags(): string[] {
    return [...this.props.tags];
  }

  get status(): DestinationStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
