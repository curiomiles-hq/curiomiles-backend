import { DomainError } from '../errors/domain.error.js';

export const TRIP_OPERATED_BY = ['in_house', 'partner'] as const;
export type TripOperatedBy = (typeof TRIP_OPERATED_BY)[number];

export const TRIP_VISIBILITIES = ['public', 'internal'] as const;
export type TripVisibility = (typeof TRIP_VISIBILITIES)[number];

export const TRIP_LIFECYCLES = ['draft', 'in_review', 'published'] as const;
export type TripLifecycle = (typeof TRIP_LIFECYCLES)[number];

export const TRIP_TYPES = ['community', 'customised'] as const;
export type TripType = (typeof TRIP_TYPES)[number];

export const TRIP_DEPARTURE_MODES = ['fixed_dates', 'on_request'] as const;
export type TripDepartureMode = (typeof TRIP_DEPARTURE_MODES)[number];

export const TRIP_ITINERARY_MODES = [
  'starts_on_day_1',
  'starts_with_overnight_journey',
  'ends_with_overnight_journey',
] as const;
export type TripItineraryMode = (typeof TRIP_ITINERARY_MODES)[number];

export const TRIP_DAY_KINDS = ['start', 'day', 'end'] as const;
export type TripDayKind = (typeof TRIP_DAY_KINDS)[number];

export interface TripDestination {
  cityId: string;
  name: string;
  countryId: string;
  countryName: string;
  regionId: string;
  regionName: string;
  isPrimary: boolean;
}

export interface TripItineraryDay {
  id: string;
  kind: TripDayKind;
  dayNumber: number | null;
  title: string;
  overnightIn: string;
  description: string;
}

export interface TripProps {
  id: string;
  operatedBy: TripOperatedBy;
  title: string;
  slug: string;
  summary: string;
  description: string;
  visibility: TripVisibility;
  lifecycle: TripLifecycle;
  publishVersion: string;
  tripCode: string | null;
  tripType: TripType;
  departureMode: TripDepartureMode;
  destinations: TripDestination[];
  startDestinationId: string | null;
  endDestinationId: string | null;
  startPoint: string;
  endPoint: string;
  itineraryMode: TripItineraryMode;
  durationDays: number;
  itinerary: TripItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTripInput {
  id: string;
  operatedBy?: TripOperatedBy;
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  visibility?: TripVisibility;
  lifecycle?: TripLifecycle;
  publishVersion?: string;
  tripCode?: string | null;
  tripType?: TripType;
  departureMode?: TripDepartureMode;
  destinations?: TripDestination[];
  startDestinationId?: string | null;
  endDestinationId?: string | null;
  startPoint?: string;
  endPoint?: string;
  itineraryMode?: TripItineraryMode;
  durationDays?: number;
  itinerary?: TripItineraryDay[];
  inclusions?: string[];
  exclusions?: string[];
  now?: Date;
}

export type UpdateTripInput = Partial<Omit<TripProps, 'id' | 'createdAt' | 'updatedAt'>> & {
  now?: Date;
};

const TITLE_MAX = 200;
const SLUG_MAX = 200;
const SUMMARY_MAX = 1_000;
const DESCRIPTION_MAX = 20_000;
const VERSION_MAX = 50;
const TRIP_CODE_MAX = 50;
const POINT_MAX = 300;
const DESTINATION_NAME_MAX = 200;
const COUNTRY_NAME_MAX = 200;
const REGION_NAME_MAX = 200;
const DAY_TITLE_MAX = 150;
const OVERNIGHT_MAX = 200;
const DAY_DESCRIPTION_MAX = 5_000;
const LIST_ITEM_MAX = 500;
const MAX_DESTINATIONS = 20;
const MAX_DAYS = 32;
const MAX_LIST_ITEMS = 50;

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function normalizeRequiredText(
  value: string | null | undefined,
  label: string,
  minLength: number,
  maxLength: number,
  code: string,
): string {
  const normalized = normalizeText(value);
  if (normalized.length < minLength || normalized.length > maxLength) {
    throw new DomainError(
      `${label} must be between ${minLength} and ${maxLength} characters.`,
      code,
    );
  }
  return normalized;
}

function normalizeOptionalText(
  value: string | null | undefined,
  label: string,
  maxLength: number,
  code: string,
): string {
  const normalized = normalizeText(value);
  if (normalized.length > maxLength) {
    throw new DomainError(`${label} must be at most ${maxLength} characters.`, code);
  }
  return normalized;
}

function normalizeSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length < 2 || slug.length > SLUG_MAX) {
    throw new DomainError(
      `Slug must be between 2 and ${SLUG_MAX} characters after normalization.`,
      'INVALID_TRIP_SLUG',
    );
  }
  return slug;
}

function normalizeEnum<T extends string>(
  value: string,
  allowed: readonly T[],
  code: string,
  label: string,
): T {
  if (!allowed.includes(value as T)) {
    throw new DomainError(`${label} is invalid.`, code);
  }
  return value as T;
}

function normalizeDuration(value: number, code = 'INVALID_TRIP_DURATION'): number {
  if (!Number.isInteger(value) || value < 1 || value > 30) {
    throw new DomainError('Trip duration must be an integer between 1 and 30 days.', code);
  }
  return value;
}

function normalizeDestinations(destinations: TripDestination[]): TripDestination[] {
  if (destinations.length > MAX_DESTINATIONS) {
    throw new DomainError(
      `A trip can have at most ${MAX_DESTINATIONS} destinations.`,
      'TOO_MANY_TRIP_DESTINATIONS',
    );
  }

  const seen = new Set<string>();
  let primaryCount = 0;
  const normalized = destinations.map((destination) => {
    const cityId = normalizeText(destination.cityId);
    if (!cityId) {
      throw new DomainError('Destination city id is required.', 'INVALID_TRIP_DESTINATION');
    }
    if (seen.has(cityId)) {
      throw new DomainError(
        `Destination "${cityId}" was added more than once.`,
        'DUPLICATE_TRIP_DESTINATION',
      );
    }
    seen.add(cityId);
    if (destination.isPrimary) {
      primaryCount += 1;
    }

    return {
      cityId,
      name: normalizeOptionalText(
        destination.name,
        'Destination name',
        DESTINATION_NAME_MAX,
        'INVALID_TRIP_DESTINATION',
      ),
      countryId: normalizeText(destination.countryId),
      countryName: normalizeOptionalText(
        destination.countryName,
        'Destination country',
        COUNTRY_NAME_MAX,
        'INVALID_TRIP_DESTINATION',
      ),
      regionId: normalizeText(destination.regionId),
      regionName: normalizeOptionalText(
        destination.regionName,
        'Destination region',
        REGION_NAME_MAX,
        'INVALID_TRIP_DESTINATION',
      ),
      isPrimary: Boolean(destination.isPrimary),
    };
  });

  if (primaryCount > 1) {
    throw new DomainError(
      'Only one destination can be marked as primary.',
      'MULTIPLE_PRIMARY_TRIP_DESTINATIONS',
    );
  }

  return normalized;
}

function normalizeItinerary(days: TripItineraryDay[]): TripItineraryDay[] {
  if (days.length > MAX_DAYS) {
    throw new DomainError(`An itinerary can have at most ${MAX_DAYS} days.`, 'TOO_MANY_TRIP_DAYS');
  }

  const seen = new Set<string>();
  return days.map((day) => {
    const id = normalizeText(day.id);
    if (!id) {
      throw new DomainError('Itinerary day id is required.', 'INVALID_TRIP_DAY');
    }
    if (seen.has(id)) {
      throw new DomainError('Itinerary day ids must be unique.', 'DUPLICATE_TRIP_DAY');
    }
    seen.add(id);

    const kind = normalizeEnum(day.kind, TRIP_DAY_KINDS, 'INVALID_TRIP_DAY_KIND', 'Day kind');
    const dayNumber =
      kind === 'day'
        ? (() => {
            if (day.dayNumber === null || !Number.isInteger(day.dayNumber) || day.dayNumber < 1) {
              throw new DomainError(
                'A regular itinerary day needs a positive day number.',
                'INVALID_TRIP_DAY_NUMBER',
              );
            }
            return day.dayNumber;
          })()
        : null;

    return {
      id,
      kind,
      dayNumber,
      title: normalizeOptionalText(day.title, 'Day title', DAY_TITLE_MAX, 'INVALID_TRIP_DAY_TITLE'),
      overnightIn: normalizeOptionalText(
        day.overnightIn,
        'Overnight location',
        OVERNIGHT_MAX,
        'INVALID_TRIP_OVERNIGHT',
      ),
      description: normalizeOptionalText(
        day.description,
        'Day description',
        DAY_DESCRIPTION_MAX,
        'INVALID_TRIP_DAY_DESCRIPTION',
      ),
    };
  });
}

function normalizeList(values: string[], label: string, code: string): string[] {
  if (values.length > MAX_LIST_ITEMS) {
    throw new DomainError(`${label} can have at most ${MAX_LIST_ITEMS} items.`, code);
  }
  return values.map((value) => {
    const normalized = normalizeText(value);
    if (!normalized || normalized.length > LIST_ITEM_MAX) {
      throw new DomainError(
        `Each ${label.toLowerCase()} item must be 1–${LIST_ITEM_MAX} characters.`,
        code,
      );
    }
    return normalized;
  });
}

export function tripDayLabel(day: Pick<TripItineraryDay, 'kind' | 'dayNumber'>): string {
  if (day.kind === 'start') {
    return 'Start Day';
  }
  if (day.kind === 'end') {
    return 'End Day';
  }
  return `Day ${day.dayNumber ?? 1}`;
}

export class Trip {
  private constructor(private readonly props: TripProps) {}

  static create(input: CreateTripInput): Trip {
    const now = input.now ?? new Date();
    const operatedBy = normalizeEnum(
      input.operatedBy ?? 'in_house',
      TRIP_OPERATED_BY,
      'INVALID_TRIP_OPERATED_BY',
      'Operated by',
    );
    const visibility = normalizeEnum(
      input.visibility ?? 'internal',
      TRIP_VISIBILITIES,
      'INVALID_TRIP_VISIBILITY',
      'Visibility',
    );
    const lifecycle = normalizeEnum(
      input.lifecycle ?? 'draft',
      TRIP_LIFECYCLES,
      'INVALID_TRIP_LIFECYCLE',
      'Lifecycle',
    );
    const tripType = normalizeEnum(
      input.tripType ?? 'community',
      TRIP_TYPES,
      'INVALID_TRIP_TYPE',
      'Trip type',
    );
    const departureMode = normalizeEnum(
      input.departureMode ?? 'on_request',
      TRIP_DEPARTURE_MODES,
      'INVALID_TRIP_DEPARTURE_MODE',
      'Departure mode',
    );
    const itineraryMode = normalizeEnum(
      input.itineraryMode ?? 'starts_on_day_1',
      TRIP_ITINERARY_MODES,
      'INVALID_TRIP_ITINERARY_MODE',
      'Itinerary mode',
    );
    const destinations = normalizeDestinations(input.destinations ?? []);
    const itinerary = normalizeItinerary(input.itinerary ?? []);
    const destinationIds = new Set(destinations.map((destination) => destination.cityId));
    const startDestinationId = normalizeText(input.startDestinationId) || null;
    const endDestinationId = normalizeText(input.endDestinationId) || null;

    if (startDestinationId && !destinationIds.has(startDestinationId)) {
      throw new DomainError(
        'Start destination must be one of the trip destinations.',
        'INVALID_TRIP_START_DESTINATION',
      );
    }
    if (endDestinationId && !destinationIds.has(endDestinationId)) {
      throw new DomainError(
        'End destination must be one of the trip destinations.',
        'INVALID_TRIP_END_DESTINATION',
      );
    }

    const tripCode = normalizeText(input.tripCode) || null;
    if (tripCode && tripCode.length > TRIP_CODE_MAX) {
      throw new DomainError(
        `Trip code must be at most ${TRIP_CODE_MAX} characters.`,
        'INVALID_TRIP_CODE',
      );
    }

    return new Trip({
      id: input.id,
      operatedBy,
      title: normalizeRequiredText(input.title, 'Trip title', 2, TITLE_MAX, 'INVALID_TRIP_TITLE'),
      slug: normalizeSlug(input.slug),
      summary: normalizeOptionalText(input.summary, 'Summary', SUMMARY_MAX, 'INVALID_TRIP_SUMMARY'),
      description: normalizeOptionalText(
        input.description,
        'Description',
        DESCRIPTION_MAX,
        'INVALID_TRIP_DESCRIPTION',
      ),
      visibility,
      lifecycle,
      publishVersion:
        normalizeOptionalText(
          input.publishVersion ?? '1',
          'Publish version',
          VERSION_MAX,
          'INVALID_TRIP_VERSION',
        ) || '1',
      tripCode,
      tripType,
      departureMode,
      destinations,
      startDestinationId,
      endDestinationId,
      startPoint: normalizeOptionalText(
        input.startPoint,
        'Start point',
        POINT_MAX,
        'INVALID_TRIP_START_POINT',
      ),
      endPoint: normalizeOptionalText(
        input.endPoint,
        'End point',
        POINT_MAX,
        'INVALID_TRIP_END_POINT',
      ),
      itineraryMode,
      durationDays: normalizeDuration(input.durationDays ?? 1),
      itinerary,
      inclusions: normalizeList(input.inclusions ?? [], 'Inclusions', 'INVALID_TRIP_INCLUSIONS'),
      exclusions: normalizeList(input.exclusions ?? [], 'Exclusions', 'INVALID_TRIP_EXCLUSIONS'),
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: TripProps): Trip {
    return new Trip(props);
  }

  updateDetails(input: UpdateTripInput): Trip {
    const now = input.now ?? new Date();
    const destinations =
      input.destinations !== undefined
        ? normalizeDestinations(input.destinations)
        : this.props.destinations;
    const destinationIds = new Set(destinations.map((destination) => destination.cityId));
    const rawStart =
      input.startDestinationId !== undefined
        ? input.startDestinationId
        : this.props.startDestinationId;
    const rawEnd =
      input.endDestinationId !== undefined ? input.endDestinationId : this.props.endDestinationId;
    const startDestinationId = normalizeText(rawStart) || null;
    const endDestinationId = normalizeText(rawEnd) || null;

    if (startDestinationId && !destinationIds.has(startDestinationId)) {
      throw new DomainError(
        'Start destination must be one of the trip destinations.',
        'INVALID_TRIP_START_DESTINATION',
      );
    }
    if (endDestinationId && !destinationIds.has(endDestinationId)) {
      throw new DomainError(
        'End destination must be one of the trip destinations.',
        'INVALID_TRIP_END_DESTINATION',
      );
    }

    const tripCode =
      input.tripCode !== undefined ? normalizeText(input.tripCode) || null : this.props.tripCode;
    if (tripCode && tripCode.length > TRIP_CODE_MAX) {
      throw new DomainError(
        `Trip code must be at most ${TRIP_CODE_MAX} characters.`,
        'INVALID_TRIP_CODE',
      );
    }

    return new Trip({
      ...this.props,
      operatedBy:
        input.operatedBy !== undefined
          ? normalizeEnum(
              input.operatedBy,
              TRIP_OPERATED_BY,
              'INVALID_TRIP_OPERATED_BY',
              'Operated by',
            )
          : this.props.operatedBy,
      title:
        input.title !== undefined
          ? normalizeRequiredText(input.title, 'Trip title', 2, TITLE_MAX, 'INVALID_TRIP_TITLE')
          : this.props.title,
      slug: input.slug !== undefined ? normalizeSlug(input.slug) : this.props.slug,
      summary:
        input.summary !== undefined
          ? normalizeOptionalText(input.summary, 'Summary', SUMMARY_MAX, 'INVALID_TRIP_SUMMARY')
          : this.props.summary,
      description:
        input.description !== undefined
          ? normalizeOptionalText(
              input.description,
              'Description',
              DESCRIPTION_MAX,
              'INVALID_TRIP_DESCRIPTION',
            )
          : this.props.description,
      visibility:
        input.visibility !== undefined
          ? normalizeEnum(
              input.visibility,
              TRIP_VISIBILITIES,
              'INVALID_TRIP_VISIBILITY',
              'Visibility',
            )
          : this.props.visibility,
      lifecycle:
        input.lifecycle !== undefined
          ? normalizeEnum(input.lifecycle, TRIP_LIFECYCLES, 'INVALID_TRIP_LIFECYCLE', 'Lifecycle')
          : this.props.lifecycle,
      publishVersion:
        input.publishVersion !== undefined
          ? normalizeOptionalText(
              input.publishVersion,
              'Publish version',
              VERSION_MAX,
              'INVALID_TRIP_VERSION',
            ) || '1'
          : this.props.publishVersion,
      tripCode,
      tripType:
        input.tripType !== undefined
          ? normalizeEnum(input.tripType, TRIP_TYPES, 'INVALID_TRIP_TYPE', 'Trip type')
          : this.props.tripType,
      departureMode:
        input.departureMode !== undefined
          ? normalizeEnum(
              input.departureMode,
              TRIP_DEPARTURE_MODES,
              'INVALID_TRIP_DEPARTURE_MODE',
              'Departure mode',
            )
          : this.props.departureMode,
      destinations,
      startDestinationId,
      endDestinationId,
      startPoint:
        input.startPoint !== undefined
          ? normalizeOptionalText(
              input.startPoint,
              'Start point',
              POINT_MAX,
              'INVALID_TRIP_START_POINT',
            )
          : this.props.startPoint,
      endPoint:
        input.endPoint !== undefined
          ? normalizeOptionalText(input.endPoint, 'End point', POINT_MAX, 'INVALID_TRIP_END_POINT')
          : this.props.endPoint,
      itineraryMode:
        input.itineraryMode !== undefined
          ? normalizeEnum(
              input.itineraryMode,
              TRIP_ITINERARY_MODES,
              'INVALID_TRIP_ITINERARY_MODE',
              'Itinerary mode',
            )
          : this.props.itineraryMode,
      durationDays:
        input.durationDays !== undefined
          ? normalizeDuration(input.durationDays)
          : this.props.durationDays,
      itinerary:
        input.itinerary !== undefined ? normalizeItinerary(input.itinerary) : this.props.itinerary,
      inclusions:
        input.inclusions !== undefined
          ? normalizeList(input.inclusions, 'Inclusions', 'INVALID_TRIP_INCLUSIONS')
          : this.props.inclusions,
      exclusions:
        input.exclusions !== undefined
          ? normalizeList(input.exclusions, 'Exclusions', 'INVALID_TRIP_EXCLUSIONS')
          : this.props.exclusions,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }
  get operatedBy(): TripOperatedBy {
    return this.props.operatedBy;
  }
  get title(): string {
    return this.props.title;
  }
  get slug(): string {
    return this.props.slug;
  }
  get summary(): string {
    return this.props.summary;
  }
  get description(): string {
    return this.props.description;
  }
  get visibility(): TripVisibility {
    return this.props.visibility;
  }
  get lifecycle(): TripLifecycle {
    return this.props.lifecycle;
  }
  get publishVersion(): string {
    return this.props.publishVersion;
  }
  get tripCode(): string | null {
    return this.props.tripCode;
  }
  get tripType(): TripType {
    return this.props.tripType;
  }
  get departureMode(): TripDepartureMode {
    return this.props.departureMode;
  }
  get destinations(): TripDestination[] {
    return this.props.destinations.map((destination) => ({ ...destination }));
  }
  get startDestinationId(): string | null {
    return this.props.startDestinationId;
  }
  get endDestinationId(): string | null {
    return this.props.endDestinationId;
  }
  get startPoint(): string {
    return this.props.startPoint;
  }
  get endPoint(): string {
    return this.props.endPoint;
  }
  get itineraryMode(): TripItineraryMode {
    return this.props.itineraryMode;
  }
  get durationDays(): number {
    return this.props.durationDays;
  }
  get itinerary(): TripItineraryDay[] {
    return this.props.itinerary.map((day) => ({ ...day }));
  }
  get inclusions(): string[] {
    return [...this.props.inclusions];
  }
  get exclusions(): string[] {
    return [...this.props.exclusions];
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  toProps(): TripProps {
    return {
      ...this.props,
      destinations: this.destinations,
      itinerary: this.itinerary,
      inclusions: [...this.props.inclusions],
      exclusions: [...this.props.exclusions],
    };
  }
}
