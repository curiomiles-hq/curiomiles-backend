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

export const TRIP_DAY_COMPONENT_TYPES = ['stay', 'transfer', 'activity', 'meal'] as const;
export type TripDayComponentType = (typeof TRIP_DAY_COMPONENT_TYPES)[number];

export const TRIP_TRANSFER_MODES = ['roadways', 'waterways', 'airways'] as const;
export type TripTransferMode = (typeof TRIP_TRANSFER_MODES)[number];

export const TRIP_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type TripMeal = (typeof TRIP_MEALS)[number];

export interface TripStayComponent {
  id: string;
  type: 'stay';
  serviceId: string | null;
  name: string;
}

export interface TripTransferComponent {
  id: string;
  type: 'transfer';
  fromDestinationId: string;
  toDestinationId: string;
  travelTimeMinutes: number;
  mode: TripTransferMode;
}

export interface TripActivityComponent {
  id: string;
  type: 'activity';
  serviceId: string | null;
  name: string;
}

export interface TripMealComponent {
  id: string;
  type: 'meal';
  meals: TripMeal[];
  title: string;
}

export type TripDayComponent =
  TripStayComponent | TripTransferComponent | TripActivityComponent | TripMealComponent;

export type TripDayComponentInput =
  | { id?: string; type: 'stay'; serviceId?: string | null; name: string }
  | {
      id?: string;
      type: 'transfer';
      fromDestinationId: string;
      toDestinationId: string;
      travelTimeMinutes: number;
      mode: TripTransferMode;
    }
  | { id?: string; type: 'activity'; serviceId?: string | null; name: string }
  | { id?: string; type: 'meal'; meals: TripMeal[]; title?: string };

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
  components: TripDayComponent[];
}

export interface TripItineraryDayInput {
  id?: string;
  kind: TripDayKind;
  dayNumber?: number | null;
  title?: string;
  overnightIn?: string;
  description?: string;
  components?: TripDayComponentInput[];
}

export interface TripHeroMedia {
  desktopImageUrl: string;
  desktopImageAlt: string;
  mobileImageUrl: string;
  mobileImageAlt: string;
}

export interface TripFomoBadges {
  womenTravellersInterested: boolean;
  seatsLeft: number | null;
  peopleInterested: number | null;
  almostBooked: boolean;
}

export interface TripVibeMeter {
  rating: number;
  description: string;
  fomo: TripFomoBadges;
}

export interface TripReview {
  id: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
}

export interface TripCaptain {
  name: string;
  phone: string;
  email: string;
}

export interface TripFaq {
  id: string;
  question: string;
  answer: string;
}

export interface TripContentBlock {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

export interface TripContent {
  time: number | null;
  version: string;
  blocks: TripContentBlock[];
}

export interface TripContentBlockInput {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

export interface TripContentInput {
  time?: number | null;
  version?: string;
  blocks?: TripContentBlockInput[];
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
  heroMedia: TripHeroMedia;
  vibeMeter: TripVibeMeter;
  reviews: TripReview[];
  tripCaptain: TripCaptain | null;
  faqs: TripFaq[];
  content: TripContent;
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
  itinerary?: TripItineraryDayInput[];
  inclusions?: string[];
  exclusions?: string[];
  heroMedia?: TripHeroMedia;
  vibeMeter?: TripVibeMeter;
  reviews?: TripReview[];
  tripCaptain?: TripCaptain | null;
  faqs?: TripFaq[];
  content?: TripContentInput;
  now?: Date;
}

export type UpdateTripInput = Partial<
  Omit<TripProps, 'id' | 'createdAt' | 'updatedAt' | 'itinerary' | 'content'>
> & {
  itinerary?: TripItineraryDayInput[];
  content?: TripContentInput;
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
const COMPONENT_NAME_MAX = 200;
const COMPONENT_TITLE_MAX = 200;
const MIN_TRANSFER_MINUTES = 1;
const MAX_TRANSFER_MINUTES = 10_080;
const MAX_DAY_COMPONENTS = 30;
const LIST_ITEM_MAX = 500;
const MAX_DESTINATIONS = 20;
const MAX_DAYS = 32;
const MAX_LIST_ITEMS = 50;
const MEDIA_URL_MAX = 2_000;
const MEDIA_ALT_MAX = 250;
const VIBE_DESCRIPTION_MAX = 3_000;
const REVIEW_TITLE_MAX = 150;
const REVIEW_COMMENT_MAX = 3_000;
const CAPTAIN_NAME_MAX = 100;
const CAPTAIN_PHONE_MAX = 40;
const CAPTAIN_EMAIL_MAX = 254;
const FAQ_QUESTION_MAX = 300;
const FAQ_ANSWER_MAX = 3_000;
const MAX_REVIEWS = 50;
const MAX_FAQS = 50;
const MAX_CONTENT_BLOCKS = 200;
const CONTENT_BLOCK_ID_MAX = 100;
const CONTENT_BLOCK_TYPE_MAX = 50;
const CONTENT_VERSION_MAX = 20;
const CONTENT_JSON_MAX = 500_000;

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

function normalizeDayComponents(
  components: TripDayComponentInput[] | undefined,
  destinationIds: Set<string>,
): TripDayComponent[] {
  const list = components ?? [];
  if (list.length > MAX_DAY_COMPONENTS) {
    throw new DomainError(
      `A day can have at most ${MAX_DAY_COMPONENTS} components.`,
      'TOO_MANY_TRIP_COMPONENTS',
    );
  }

  const seen = new Set<string>();
  return list.map((component) => {
    const id = normalizeText(component.id);
    if (!id || seen.has(id)) {
      throw new DomainError(
        'Day component ids must be present and unique within a day.',
        'INVALID_TRIP_COMPONENT',
      );
    }
    seen.add(id);

    if (component.type === 'stay' || component.type === 'activity') {
      return {
        id,
        type: component.type,
        serviceId: normalizeText(component.serviceId) || null,
        name: normalizeRequiredText(
          component.name,
          'Component name',
          1,
          COMPONENT_NAME_MAX,
          'INVALID_TRIP_COMPONENT',
        ),
      };
    }

    if (component.type === 'transfer') {
      const fromDestinationId = normalizeText(component.fromDestinationId);
      const toDestinationId = normalizeText(component.toDestinationId);
      if (!destinationIds.has(fromDestinationId) || !destinationIds.has(toDestinationId)) {
        throw new DomainError(
          'Transfer endpoints must be trip destinations.',
          'INVALID_TRIP_TRANSFER',
        );
      }
      if (fromDestinationId === toDestinationId) {
        throw new DomainError(
          'A transfer must start and end at different destinations.',
          'INVALID_TRIP_TRANSFER',
        );
      }
      if (
        !Number.isInteger(component.travelTimeMinutes) ||
        component.travelTimeMinutes < MIN_TRANSFER_MINUTES ||
        component.travelTimeMinutes > MAX_TRANSFER_MINUTES
      ) {
        throw new DomainError(
          `Transfer time must be between ${MIN_TRANSFER_MINUTES} and ${MAX_TRANSFER_MINUTES} minutes.`,
          'INVALID_TRIP_TRANSFER',
        );
      }
      return {
        id,
        type: 'transfer',
        fromDestinationId,
        toDestinationId,
        travelTimeMinutes: component.travelTimeMinutes,
        mode: normalizeEnum(
          component.mode,
          TRIP_TRANSFER_MODES,
          'INVALID_TRIP_TRANSFER',
          'Transfer mode',
        ),
      };
    }

    const meals = [
      ...new Set(
        (component.meals ?? []).map((meal) =>
          normalizeEnum(meal, TRIP_MEALS, 'INVALID_TRIP_MEAL', 'Meal'),
        ),
      ),
    ];
    if (!meals.length) {
      throw new DomainError('A meal component needs at least one meal.', 'INVALID_TRIP_MEAL');
    }

    return {
      id,
      type: 'meal',
      meals,
      title: normalizeOptionalText(
        component.title,
        'Meal title',
        COMPONENT_TITLE_MAX,
        'INVALID_TRIP_MEAL',
      ),
    };
  });
}

function normalizeItinerary(
  days: TripItineraryDayInput[],
  destinationIds: Set<string>,
): TripItineraryDay[] {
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
    const rawDayNumber = day.dayNumber;
    const dayNumber =
      kind === 'day'
        ? (() => {
            if (
              rawDayNumber === null ||
              rawDayNumber === undefined ||
              !Number.isInteger(rawDayNumber) ||
              rawDayNumber < 1
            ) {
              throw new DomainError(
                'A regular itinerary day needs a positive day number.',
                'INVALID_TRIP_DAY_NUMBER',
              );
            }
            return rawDayNumber;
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
      components: normalizeDayComponents(day.components, destinationIds),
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

function normalizeMediaUrl(value: string, label: string): string {
  const normalized = normalizeText(value);
  if (!normalized) {
    return '';
  }
  if (normalized.length > MEDIA_URL_MAX || !/^https?:\/\//i.test(normalized)) {
    throw new DomainError(
      `${label} must be an http(s) URL of at most ${MEDIA_URL_MAX} characters.`,
      'INVALID_TRIP_MEDIA_URL',
    );
  }
  return normalized;
}

function normalizeHeroMedia(input: TripHeroMedia | undefined): TripHeroMedia {
  return {
    desktopImageUrl: normalizeMediaUrl(input?.desktopImageUrl ?? '', 'Desktop hero image'),
    desktopImageAlt: normalizeOptionalText(
      input?.desktopImageAlt,
      'Desktop hero alt text',
      MEDIA_ALT_MAX,
      'INVALID_TRIP_MEDIA_ALT',
    ),
    mobileImageUrl: normalizeMediaUrl(input?.mobileImageUrl ?? '', 'Mobile hero image'),
    mobileImageAlt: normalizeOptionalText(
      input?.mobileImageAlt,
      'Mobile hero alt text',
      MEDIA_ALT_MAX,
      'INVALID_TRIP_MEDIA_ALT',
    ),
  };
}

function normalizeFomoCount(
  value: number | null | undefined,
  label: string,
  max: number,
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new DomainError(
      `${label} must be a whole number between 0 and ${max}.`,
      'INVALID_TRIP_FOMO',
    );
  }
  return value;
}

function normalizeVibeMeter(input: TripVibeMeter | undefined): TripVibeMeter {
  if (
    input?.rating !== undefined &&
    (!Number.isInteger(input.rating) || input.rating < 0 || input.rating > 5)
  ) {
    throw new DomainError(
      'Vibe rating must be a whole number from 0 to 5.',
      'INVALID_TRIP_VIBE_RATING',
    );
  }

  return {
    rating: input?.rating ?? 0,
    description: normalizeOptionalText(
      input?.description,
      'Vibe description',
      VIBE_DESCRIPTION_MAX,
      'INVALID_TRIP_VIBE_DESCRIPTION',
    ),
    fomo: {
      womenTravellersInterested: Boolean(input?.fomo?.womenTravellersInterested),
      seatsLeft: normalizeFomoCount(input?.fomo?.seatsLeft, 'Seats left', 100_000),
      peopleInterested: normalizeFomoCount(
        input?.fomo?.peopleInterested,
        'People interested',
        1_000_000,
      ),
      almostBooked: Boolean(input?.fomo?.almostBooked),
    },
  };
}

function normalizeReviews(reviews: TripReview[]): TripReview[] {
  if (reviews.length > MAX_REVIEWS) {
    throw new DomainError(
      `A trip can have at most ${MAX_REVIEWS} reviews.`,
      'TOO_MANY_TRIP_REVIEWS',
    );
  }

  const seen = new Set<string>();
  return reviews.map((review) => {
    const id = normalizeText(review.id);
    if (!id || seen.has(id)) {
      throw new DomainError('Review ids must be present and unique.', 'INVALID_TRIP_REVIEW');
    }
    seen.add(id);
    if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) {
      throw new DomainError(
        'Review rating must be a whole number from 1 to 5.',
        'INVALID_TRIP_REVIEW_RATING',
      );
    }

    return {
      id,
      reviewerName: normalizeRequiredText(
        review.reviewerName,
        'Reviewer name',
        2,
        100,
        'INVALID_TRIP_REVIEW',
      ),
      rating: review.rating,
      title: normalizeOptionalText(
        review.title,
        'Review title',
        REVIEW_TITLE_MAX,
        'INVALID_TRIP_REVIEW',
      ),
      comment: normalizeRequiredText(
        review.comment,
        'Review comment',
        1,
        REVIEW_COMMENT_MAX,
        'INVALID_TRIP_REVIEW',
      ),
    };
  });
}

function normalizeCaptain(input: TripCaptain | null | undefined): TripCaptain | null {
  if (input === null || input === undefined) {
    return null;
  }
  const name = normalizeText(input.name);
  const phone = normalizeText(input.phone);
  const email = normalizeText(input.email);
  if (!name && !phone && !email) {
    return null;
  }
  if (name.length < 1 || name.length > CAPTAIN_NAME_MAX) {
    throw new DomainError(
      `Captain name must be between 1 and ${CAPTAIN_NAME_MAX} characters.`,
      'INVALID_TRIP_CAPTAIN',
    );
  }
  if (phone.length > CAPTAIN_PHONE_MAX) {
    throw new DomainError(
      `Captain phone must be at most ${CAPTAIN_PHONE_MAX} characters.`,
      'INVALID_TRIP_CAPTAIN',
    );
  }
  if (email.length > CAPTAIN_EMAIL_MAX || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new DomainError('Captain email is invalid.', 'INVALID_TRIP_CAPTAIN');
  }
  return { name, phone, email };
}

function normalizeFaqs(faqs: TripFaq[]): TripFaq[] {
  if (faqs.length > MAX_FAQS) {
    throw new DomainError(`A trip can have at most ${MAX_FAQS} FAQs.`, 'TOO_MANY_TRIP_FAQS');
  }

  const seen = new Set<string>();
  return faqs.map((faq) => {
    const id = normalizeText(faq.id);
    if (!id || seen.has(id)) {
      throw new DomainError('FAQ ids must be present and unique.', 'INVALID_TRIP_FAQ');
    }
    seen.add(id);

    return {
      id,
      question: normalizeRequiredText(
        faq.question,
        'FAQ question',
        3,
        FAQ_QUESTION_MAX,
        'INVALID_TRIP_FAQ',
      ),
      answer: normalizeRequiredText(
        faq.answer,
        'FAQ answer',
        1,
        FAQ_ANSWER_MAX,
        'INVALID_TRIP_FAQ',
      ),
    };
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeContent(input: TripContentInput | null | undefined): TripContent {
  const blocks = input?.blocks ?? [];
  if (blocks.length > MAX_CONTENT_BLOCKS) {
    throw new DomainError(
      `A content block can have at most ${MAX_CONTENT_BLOCKS} editor blocks.`,
      'INVALID_TRIP_CONTENT',
    );
  }

  const seen = new Set<string>();
  const normalizedBlocks = blocks.map((block) => {
    const id = normalizeText(block.id);
    if (!id || id.length > CONTENT_BLOCK_ID_MAX || seen.has(id)) {
      throw new DomainError(
        'Content block ids must be present and unique.',
        'INVALID_TRIP_CONTENT',
      );
    }
    seen.add(id);

    const type = normalizeText(block.type);
    if (!type || type.length > CONTENT_BLOCK_TYPE_MAX) {
      throw new DomainError('Content block type is invalid.', 'INVALID_TRIP_CONTENT');
    }
    if (!isPlainObject(block.data)) {
      throw new DomainError('Content block data must be an object.', 'INVALID_TRIP_CONTENT');
    }

    return { id, type, data: block.data };
  });

  const time = input?.time ?? null;
  if (time !== null && (!Number.isFinite(time) || time < 0)) {
    throw new DomainError('Content block timestamp is invalid.', 'INVALID_TRIP_CONTENT');
  }
  const version = normalizeOptionalText(
    input?.version,
    'Content block version',
    CONTENT_VERSION_MAX,
    'INVALID_TRIP_CONTENT',
  );

  const content: TripContent = { time, version, blocks: normalizedBlocks };
  if (JSON.stringify(content).length > CONTENT_JSON_MAX) {
    throw new DomainError('Content block is too large.', 'INVALID_TRIP_CONTENT');
  }
  return content;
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
    const destinationIds = new Set(destinations.map((destination) => destination.cityId));
    const itinerary = normalizeItinerary(input.itinerary ?? [], destinationIds);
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
      heroMedia: normalizeHeroMedia(input.heroMedia),
      vibeMeter: normalizeVibeMeter(input.vibeMeter),
      reviews: normalizeReviews(input.reviews ?? []),
      tripCaptain: normalizeCaptain(input.tripCaptain),
      faqs: normalizeFaqs(input.faqs ?? []),
      content: normalizeContent(input.content),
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
        input.itinerary !== undefined
          ? normalizeItinerary(input.itinerary, destinationIds)
          : this.props.itinerary,
      inclusions:
        input.inclusions !== undefined
          ? normalizeList(input.inclusions, 'Inclusions', 'INVALID_TRIP_INCLUSIONS')
          : this.props.inclusions,
      exclusions:
        input.exclusions !== undefined
          ? normalizeList(input.exclusions, 'Exclusions', 'INVALID_TRIP_EXCLUSIONS')
          : this.props.exclusions,
      heroMedia:
        input.heroMedia !== undefined ? normalizeHeroMedia(input.heroMedia) : this.props.heroMedia,
      vibeMeter:
        input.vibeMeter !== undefined ? normalizeVibeMeter(input.vibeMeter) : this.props.vibeMeter,
      reviews: input.reviews !== undefined ? normalizeReviews(input.reviews) : this.props.reviews,
      tripCaptain:
        input.tripCaptain !== undefined
          ? normalizeCaptain(input.tripCaptain)
          : this.props.tripCaptain,
      faqs: input.faqs !== undefined ? normalizeFaqs(input.faqs) : this.props.faqs,
      content: input.content !== undefined ? normalizeContent(input.content) : this.props.content,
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
    return this.props.itinerary.map((day) => ({
      ...day,
      components: day.components.map((component) =>
        component.type === 'meal'
          ? { ...component, meals: [...component.meals] }
          : { ...component },
      ),
    }));
  }
  get inclusions(): string[] {
    return [...this.props.inclusions];
  }
  get exclusions(): string[] {
    return [...this.props.exclusions];
  }
  get heroMedia(): TripHeroMedia {
    return { ...this.props.heroMedia };
  }
  get vibeMeter(): TripVibeMeter {
    return {
      ...this.props.vibeMeter,
      fomo: { ...this.props.vibeMeter.fomo },
    };
  }
  get reviews(): TripReview[] {
    return this.props.reviews.map((review) => ({ ...review }));
  }
  get tripCaptain(): TripCaptain | null {
    return this.props.tripCaptain ? { ...this.props.tripCaptain } : null;
  }
  get faqs(): TripFaq[] {
    return this.props.faqs.map((faq) => ({ ...faq }));
  }
  get content(): TripContent {
    return {
      ...this.props.content,
      blocks: this.props.content.blocks.map((block) => ({
        ...block,
        data: { ...block.data },
      })),
    };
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
      heroMedia: this.heroMedia,
      vibeMeter: this.vibeMeter,
      reviews: this.reviews,
      tripCaptain: this.tripCaptain,
      faqs: this.faqs,
      content: this.content,
    };
  }
}
