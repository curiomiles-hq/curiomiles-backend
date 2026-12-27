import { DomainError } from '../errors/domain.error.js';
import { normalizeGeoText } from '../services/geo-text.js';

export type DestinationStatus = 'draft' | 'pending_review' | 'verified' | 'published' | 'archived';
export type DestinationSourceType = 'geonames' | 'internal' | 'external';
export type DestinationVerificationStatus = 'unverified' | 'pending' | 'verified';
export type DestinationPublicationStatus = 'draft' | 'published' | 'archived';

export interface DestinationImage {
  url: string;
  alt: string;
}

export interface DestinationProps {
  id: string;
  name: string;
  nameKey: string;
  shortDescription: string;
  fullDescription: string;
  categoryId: string;
  subcategoryId: string;
  tags: string[];
  countryCode: string;
  admin1Code: string;
  admin1Name: string;
  admin2Code: string;
  admin2Name: string;
  cityName: string;
  latitude: number;
  longitude: number;
  address: string;
  geoPlaceId: string | null;
  sourceType: DestinationSourceType;
  externalReference: string;
  images: DestinationImage[];
  highlights: string[];
  bestTimeToVisit: string;
  notes: string;
  status: DestinationStatus;
  createdBy: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  archivedBy: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DestinationInput {
  name: string;
  shortDescription?: string;
  fullDescription?: string;
  categoryId: string;
  subcategoryId?: string;
  tags?: string[];
  countryCode: string;
  admin1Code?: string;
  admin1Name?: string;
  admin2Code?: string;
  admin2Name?: string;
  cityName?: string;
  latitude: number;
  longitude: number;
  address?: string;
  geoPlaceId?: string | null;
  sourceType?: DestinationSourceType;
  externalReference?: string;
  images?: Array<{ url: string; alt?: string }>;
  highlights?: string[];
  bestTimeToVisit?: string;
  notes?: string;
  status?: 'draft' | 'pending_review';
}

export type DestinationUpdateInput = Omit<DestinationInput, 'status'>;

type NormalizedDestinationFields = Omit<
  DestinationProps,
  | 'id'
  | 'status'
  | 'createdBy'
  | 'verifiedBy'
  | 'verifiedAt'
  | 'publishedBy'
  | 'publishedAt'
  | 'archivedBy'
  | 'archivedAt'
  | 'createdAt'
  | 'updatedAt'
>;

const IMAGE_URL_PATTERN = /^https?:\/\/.+/i;

function text(value: unknown, max: number, code: string, label: string): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length > max) {
    throw new DomainError(`${label} must be ${max} characters or fewer.`, code);
  }
  return trimmed;
}

function stringList(
  value: unknown,
  maxItems: number,
  maxLength: number,
  code: string,
  label: string,
): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new DomainError(`${label} must be a list.`, code);
  }
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const trimmed = typeof item === 'string' ? item.trim() : '';
    if (!trimmed) continue;
    if (trimmed.length > maxLength) {
      throw new DomainError(`${label} entries must be ${maxLength} characters or fewer.`, code);
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  if (result.length > maxItems) {
    throw new DomainError(`${label} can contain at most ${maxItems} entries.`, code);
  }
  return result;
}

function normalizeDestinationFields(
  input: DestinationInput | DestinationUpdateInput,
): NormalizedDestinationFields {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 160) {
    throw new DomainError(
      'Destination name must be between 2 and 160 characters.',
      'DESTINATION_NAME_INVALID',
    );
  }
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  if (!categoryId) {
    throw new DomainError('Choose a destination category.', 'DESTINATION_CATEGORY_REQUIRED');
  }
  const countryCode =
    typeof input.countryCode === 'string' ? input.countryCode.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    throw new DomainError('Choose a valid country.', 'DESTINATION_COUNTRY_INVALID');
  }
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    throw new DomainError('Latitude must be between -90 and 90.', 'DESTINATION_LATITUDE_INVALID');
  }
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    throw new DomainError(
      'Longitude must be between -180 and 180.',
      'DESTINATION_LONGITUDE_INVALID',
    );
  }
  const shortDescription = text(
    input.shortDescription,
    300,
    'DESTINATION_SHORT_DESCRIPTION_INVALID',
    'Short description',
  );
  const fullDescription = text(
    input.fullDescription,
    5000,
    'DESTINATION_FULL_DESCRIPTION_INVALID',
    'Full description',
  );
  const subcategoryId = typeof input.subcategoryId === 'string' ? input.subcategoryId.trim() : '';
  const sourceType: DestinationSourceType =
    input.sourceType === 'geonames' ||
    input.sourceType === 'external' ||
    input.sourceType === 'internal'
      ? input.sourceType
      : input.geoPlaceId
        ? 'geonames'
        : 'internal';
  const geoPlaceId =
    typeof input.geoPlaceId === 'string' && input.geoPlaceId.trim().length > 0
      ? input.geoPlaceId.trim()
      : null;
  const images: DestinationImage[] = [];
  if (input.images !== undefined) {
    if (!Array.isArray(input.images)) {
      throw new DomainError('Images must be a list.', 'DESTINATION_IMAGES_INVALID');
    }
    if (input.images.length > 20) {
      throw new DomainError('At most 20 images are allowed.', 'DESTINATION_IMAGES_INVALID');
    }
    for (const image of input.images) {
      const url = typeof image?.url === 'string' ? image.url.trim() : '';
      if (!IMAGE_URL_PATTERN.test(url) || url.length > 500) {
        throw new DomainError('Enter a valid image URL.', 'DESTINATION_IMAGE_URL_INVALID');
      }
      const alt = text(image?.alt, 160, 'DESTINATION_IMAGE_ALT_INVALID', 'Image alt text');
      images.push({ url, alt });
    }
  }
  return {
    name,
    nameKey: normalizeGeoText(name) || name.toLowerCase(),
    shortDescription,
    fullDescription,
    categoryId,
    subcategoryId,
    tags: stringList(input.tags, 20, 40, 'DESTINATION_TAGS_INVALID', 'Tags'),
    countryCode,
    admin1Code: typeof input.admin1Code === 'string' ? input.admin1Code.trim() : '',
    admin1Name: text(input.admin1Name, 120, 'DESTINATION_ADMIN_INVALID', 'State/region'),
    admin2Code: typeof input.admin2Code === 'string' ? input.admin2Code.trim() : '',
    admin2Name: text(input.admin2Name, 120, 'DESTINATION_ADMIN_INVALID', 'District'),
    cityName: text(input.cityName, 120, 'DESTINATION_CITY_INVALID', 'City/village'),
    latitude: input.latitude,
    longitude: input.longitude,
    address: text(input.address, 300, 'DESTINATION_ADDRESS_INVALID', 'Address/locality'),
    geoPlaceId,
    sourceType,
    externalReference: text(
      input.externalReference,
      300,
      'DESTINATION_EXTERNAL_REFERENCE_INVALID',
      'External reference',
    ),
    images,
    highlights: stringList(
      input.highlights,
      30,
      160,
      'DESTINATION_HIGHLIGHTS_INVALID',
      'Highlights',
    ),
    bestTimeToVisit: text(
      input.bestTimeToVisit,
      120,
      'DESTINATION_BEST_TIME_INVALID',
      'Best time to visit',
    ),
    notes: text(input.notes, 2000, 'DESTINATION_NOTES_INVALID', 'Notes'),
  };
}

export class Destination {
  private constructor(private readonly props: DestinationProps) {}

  static create(input: DestinationInput, createdBy: string): Destination {
    const fields = normalizeDestinationFields(input);
    const now = new Date().toISOString();
    return new Destination({
      ...fields,
      id: '',
      status: input.status === 'pending_review' ? 'pending_review' : 'draft',
      createdBy,
      verifiedBy: null,
      verifiedAt: null,
      publishedBy: null,
      publishedAt: null,
      archivedBy: null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static update(existing: DestinationProps, input: DestinationUpdateInput): Destination {
    const fields = normalizeDestinationFields(input);
    return new Destination({
      ...existing,
      ...fields,
      updatedAt: new Date().toISOString(),
    });
  }

  static restore(props: DestinationProps): Destination {
    return new Destination({
      ...props,
      tags: [...props.tags],
      images: props.images.map((image) => ({ ...image })),
      highlights: [...props.highlights],
    });
  }

  submitForReview(): Destination {
    if (this.props.status !== 'draft' && this.props.status !== 'archived') {
      throw new DomainError(
        'Only draft or archived destinations can be submitted for review.',
        'DESTINATION_STATUS_INVALID',
      );
    }
    return new Destination({
      ...this.props,
      status: 'pending_review',
      updatedAt: new Date().toISOString(),
    });
  }

  verify(actorId: string): Destination {
    if (this.props.status !== 'pending_review') {
      throw new DomainError(
        'Only destinations pending review can be verified.',
        'DESTINATION_NOT_PENDING_REVIEW',
      );
    }
    const now = new Date().toISOString();
    return new Destination({
      ...this.props,
      status: 'verified',
      verifiedBy: actorId,
      verifiedAt: now,
      updatedAt: now,
    });
  }

  publish(actorId: string): Destination {
    if (this.props.status !== 'verified') {
      throw new DomainError(
        'Verify the destination before publishing.',
        'DESTINATION_NOT_VERIFIED',
      );
    }
    const now = new Date().toISOString();
    return new Destination({
      ...this.props,
      status: 'published',
      publishedBy: actorId,
      publishedAt: now,
      updatedAt: now,
    });
  }

  archive(actorId: string): Destination {
    if (this.props.status === 'archived') return this;
    const now = new Date().toISOString();
    return new Destination({
      ...this.props,
      status: 'archived',
      archivedBy: actorId,
      archivedAt: now,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get status(): DestinationStatus {
    return this.props.status;
  }

  get geoPlaceId(): string | null {
    return this.props.geoPlaceId;
  }

  get verificationStatus(): DestinationVerificationStatus {
    if (this.props.status === 'verified' || this.props.status === 'published') return 'verified';
    if (this.props.status === 'pending_review') return 'pending';
    return 'unverified';
  }

  get publicationStatus(): DestinationPublicationStatus {
    if (this.props.status === 'published') return 'published';
    if (this.props.status === 'archived') return 'archived';
    return 'draft';
  }

  toProps(): DestinationProps {
    return {
      ...this.props,
      tags: [...this.props.tags],
      images: this.props.images.map((image) => ({ ...image })),
      highlights: [...this.props.highlights],
    };
  }
}
