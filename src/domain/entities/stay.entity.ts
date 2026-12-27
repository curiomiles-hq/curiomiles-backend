import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { DomainError } from '../errors/domain.error.js';

export const PHOTO_TAGS = [
  'Room',
  'Reception',
  'Exterior',
  'Lobby',
  'Dining',
  'Pool',
  'Spa',
  'Bathroom',
  'View',
  'Other',
] as const;
export type PhotoTag = (typeof PHOTO_TAGS)[number];

export const STAY_STATUSES = ['Active', 'Inactive'] as const;
export type StayStatus = (typeof STAY_STATUSES)[number];

export interface StayPhoto {
  url: string;
  tag: PhotoTag;
  alt?: string;
}

export interface StayProps {
  id: string;
  name: string;
  destinationId: string | null;
  destination: string;
  locationId: string | null;
  location: string;
  typeId: string;
  hotelCategoryId: string;
  starRating: number;
  roomOptionIds: string[];
  mapPinUrl: string;
  amenityIds: string[];
  photos: StayPhoto[];
  status: StayStatus;
  vendorPocName: string;
  vendorPocCountryCode: string;
  vendorPocNumber: string;
}

export type StayInput = Omit<StayProps, 'id' | 'destinationId' | 'locationId'> & {
  destinationId?: string | null;
  locationId?: string | null;
};

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeIdList(
  rawValues: unknown,
  required: boolean,
  requiredCode: string,
  requiredMessage: string,
  invalidCode: string,
  invalidMessage: string,
): string[] {
  if (!Array.isArray(rawValues)) {
    throw new DomainError(
      required ? requiredMessage : invalidMessage,
      required ? requiredCode : invalidCode,
    );
  }
  if (required && rawValues.length === 0) {
    throw new DomainError(requiredMessage, requiredCode);
  }

  const seen = new Set<string>();
  const ids: string[] = [];
  for (const raw of rawValues) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (id.length < 1 || id.length > 100) {
      throw new DomainError(invalidMessage, invalidCode);
    }
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function normalizeOptionalId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length > 100) {
    throw new DomainError('Destination reference is invalid.', 'STAY_DESTINATION_INVALID');
  }
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeStayInput(input: StayInput): Omit<StayProps, 'id'> {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 120) {
    throw new DomainError('Stay name must be between 2 and 120 characters.', 'STAY_NAME_INVALID');
  }

  const destination = typeof input.destination === 'string' ? input.destination.trim() : '';
  if (destination.length < 1 || destination.length > 160) {
    throw new DomainError(
      'Destination is required (max 160 characters).',
      'STAY_DESTINATION_INVALID',
    );
  }

  const location = typeof input.location === 'string' ? input.location.trim() : '';
  if (location.length > 160) {
    throw new DomainError('Location must be 160 characters or fewer.', 'STAY_LOCATION_INVALID');
  }

  const typeId = typeof input.typeId === 'string' ? input.typeId.trim() : '';
  if (typeId.length < 1 || typeId.length > 100) {
    throw new DomainError('Choose a valid stay type.', 'STAY_TYPE_INVALID');
  }

  const hotelCategoryId =
    typeof input.hotelCategoryId === 'string' ? input.hotelCategoryId.trim() : '';
  if (hotelCategoryId.length < 1 || hotelCategoryId.length > 100) {
    throw new DomainError('Choose a valid hotel category.', 'STAY_HOTEL_CATEGORY_INVALID');
  }

  if (!Number.isInteger(input.starRating) || input.starRating < 1 || input.starRating > 5) {
    throw new DomainError(
      'Star rating must be a whole number from 1 to 5.',
      'STAY_STAR_RATING_INVALID',
    );
  }

  const roomOptionIds = normalizeIdList(
    input.roomOptionIds,
    true,
    'STAY_ROOM_OPTIONS_REQUIRED',
    'Select at least one room option.',
    'STAY_ROOM_OPTION_INVALID',
    'Choose valid room options.',
  );

  const mapPinUrl = typeof input.mapPinUrl === 'string' ? input.mapPinUrl.trim() : '';
  if (mapPinUrl.length > 500 || (mapPinUrl.length > 0 && !isHttpUrl(mapPinUrl))) {
    throw new DomainError('Map pin URL must be a valid http(s) URL.', 'STAY_MAP_PIN_URL_INVALID');
  }

  const amenityIds = normalizeIdList(
    input.amenityIds,
    false,
    'STAY_AMENITIES_INVALID',
    'Choose valid amenities.',
    'STAY_AMENITY_INVALID',
    'Choose valid amenities.',
  );

  if (!Array.isArray(input.photos)) {
    throw new DomainError('Photos must be a list.', 'STAY_PHOTOS_INVALID');
  }

  if (input.photos.length > 20) {
    throw new DomainError('A stay can have at most 20 photos.', 'STAY_PHOTOS_INVALID');
  }

  const photos: StayPhoto[] = input.photos.map((photo) => {
    const url = typeof photo?.url === 'string' ? photo.url.trim() : '';
    if (url.length < 1 || url.length > 500 || !isHttpUrl(url)) {
      throw new DomainError('Each photo needs a valid http(s) URL.', 'STAY_PHOTO_INVALID');
    }
    if (!PHOTO_TAGS.includes(photo.tag)) {
      throw new DomainError('Each photo needs a valid tag.', 'STAY_PHOTO_TAG_INVALID');
    }
    const alt = typeof photo.alt === 'string' ? photo.alt.trim() : '';
    return alt ? { url, tag: photo.tag, alt: alt.slice(0, 160) } : { url, tag: photo.tag };
  });

  if (!STAY_STATUSES.includes(input.status)) {
    throw new DomainError('Status must be Active or Inactive.', 'STAY_STATUS_INVALID');
  }

  const vendorPocName = typeof input.vendorPocName === 'string' ? input.vendorPocName.trim() : '';
  if (vendorPocName.length < 2 || vendorPocName.length > 120) {
    throw new DomainError(
      'Vendor POC name must be between 2 and 120 characters.',
      'STAY_VENDOR_POC_NAME_INVALID',
    );
  }

  const vendorPocCountryCode =
    typeof input.vendorPocCountryCode === 'string' ? input.vendorPocCountryCode.trim() : '';
  if (!/^\+\d{1,4}$/.test(vendorPocCountryCode)) {
    throw new DomainError(
      'Enter a valid vendor POC country code.',
      'STAY_VENDOR_POC_COUNTRY_CODE_INVALID',
    );
  }

  const rawVendorPocNumber =
    typeof input.vendorPocNumber === 'string' ? input.vendorPocNumber.trim() : '';
  if (!/^[\d\s()-]{4,20}$/.test(rawVendorPocNumber)) {
    throw new DomainError(
      'Enter a valid vendor POC phone number.',
      'STAY_VENDOR_POC_NUMBER_INVALID',
    );
  }

  const vendorPocNumber = rawVendorPocNumber.replace(/\D/g, '');
  const parsedPhone = parsePhoneNumberFromString(`${vendorPocCountryCode}${vendorPocNumber}`);
  if (
    !parsedPhone ||
    !parsedPhone.isValid() ||
    `+${parsedPhone.countryCallingCode}` !== vendorPocCountryCode
  ) {
    throw new DomainError(
      'Enter a valid vendor POC phone number for the selected country code.',
      'STAY_VENDOR_POC_NUMBER_INVALID',
    );
  }

  return {
    name,
    destinationId: normalizeOptionalId(input.destinationId),
    destination,
    locationId: normalizeOptionalId(input.locationId),
    location,
    typeId,
    hotelCategoryId,
    starRating: input.starRating,
    roomOptionIds,
    mapPinUrl,
    amenityIds,
    photos,
    status: input.status,
    vendorPocName,
    vendorPocCountryCode,
    vendorPocNumber,
  };
}

export class Stay {
  private constructor(private readonly props: StayProps) {}

  static create(input: StayInput): Stay {
    return new Stay({ ...normalizeStayInput(input), id: '' });
  }

  static update(existing: StayProps, input: StayInput): Stay {
    return new Stay({
      ...normalizeStayInput({
        ...input,
        destinationId:
          input.destinationId === undefined ? existing.destinationId : input.destinationId,
        locationId: input.locationId === undefined ? existing.locationId : input.locationId,
      }),
      id: existing.id,
    });
  }

  static restore(props: StayProps): Stay {
    return new Stay({
      ...props,
      roomOptionIds: [...props.roomOptionIds],
      amenityIds: [...props.amenityIds],
      photos: props.photos.map((photo) => ({ ...photo })),
    });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): StayProps {
    return {
      ...this.props,
      roomOptionIds: [...this.props.roomOptionIds],
      amenityIds: [...this.props.amenityIds],
      photos: this.props.photos.map((photo) => ({ ...photo })),
    };
  }
}
