import { DomainError } from '../errors/domain.error.js';
import {
  cloneProductItinerary,
  normalizeProductItinerary,
  type ProductItinerary,
  type ProductItineraryInput,
} from './product-itinerary.entity.js';
import {
  cloneProductInclusionExclusionFaq,
  normalizeProductInclusionExclusionFaq,
  type ProductInclusionExclusionFaq,
  type ProductInclusionExclusionFaqInput,
} from './product-inclusion-exclusion-faq.entity.js';
import {
  cloneProductMedia,
  normalizeProductMedia,
  type ProductMedia,
  type ProductMediaInput,
} from './product-media.entity.js';
import {
  evaluateProductPublishingChecks,
  PRODUCT_PUBLISHING_CHECK_ERROR_CODES,
} from './product-publishing.entity.js';

export const PRODUCT_OPERATED_BY = ['in_house', 'partner', 'dmc'] as const;
export type ProductOperatedBy = (typeof PRODUCT_OPERATED_BY)[number];

export const PRODUCT_VISIBILITIES = ['public', 'internal'] as const;
export type ProductVisibility = (typeof PRODUCT_VISIBILITIES)[number];

export const PRODUCT_LIFECYCLES = ['draft', 'published'] as const;
export type ProductLifecycle = (typeof PRODUCT_LIFECYCLES)[number];

export const PRODUCT_TYPES = ['community', 'customised'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_DEPARTURE_MODES = ['fixed_dates', 'on_request'] as const;
export type ProductDepartureMode = (typeof PRODUCT_DEPARTURE_MODES)[number];

export const PRODUCT_SLUG_PREFIX = 'curiomiles.com/trip/';
export const DEFAULT_VIBE_TITLE = 'Is this trip for me?';

export const PRODUCT_PACKAGE_TIERS = ['budget', 'standard', 'premium'] as const;
export type ProductPackageTier = (typeof PRODUCT_PACKAGE_TIERS)[number];

export const PRODUCT_PACKAGE_TIER_LABELS: Record<ProductPackageTier, string> = {
  budget: 'Budget',
  standard: 'Standard',
  premium: 'Premium',
};

export interface ProductPackage {
  tier: ProductPackageTier;
  displayName: string;
}

export interface ProductPackageInput {
  tier: string;
  displayName?: string;
}

export interface ProductActivityRating {
  categoryId: string;
  stars: number;
}

export interface ProductProps {
  id: string;
  title: string;
  slug: string;
  operatedBy: ProductOperatedBy;
  dmcName: string;
  productLink: string;
  visibility: ProductVisibility;
  lifecycle: ProductLifecycle;
  productCode: string;
  productCodeKey: string;
  productType: ProductType;
  departureMode: ProductDepartureMode;
  destinationIds: string[];
  primaryDestinationId: string;
  startPoint: string;
  endPoint: string;
  minAge: number;
  maxAge: number;
  minGroupSize: number;
  maxGroupSize: number;
  womenOnly: boolean;
  eventActivityId: string | null;
  audienceIds: string[];
  themeIds: string[];
  metaTitle: string;
  metaDescription: string;
  vibeTitle: string;
  packages: ProductPackage[];
  itinerary: ProductItinerary | null;
  inclusionExclusionFaq: ProductInclusionExclusionFaq | null;
  media: ProductMedia | null;
  activityRatings: ProductActivityRating[];
  createdBy: string;
  updatedBy: string;
  publishedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  title: string;
  slug?: string;
  operatedBy: string;
  dmcName?: string;
  productLink?: string;
  visibility: string;
  productCode: string;
  productType: string;
  destinationIds: string[];
  primaryDestinationId: string;
  startPoint?: string;
  endPoint?: string;
  minAge: number;
  maxAge: number;
  minGroupSize: number;
  maxGroupSize: number;
  womenOnly?: boolean;
  eventActivityId?: string | null;
  audienceIds?: string[];
  themeIds?: string[];
  metaTitle?: string;
  metaDescription?: string;
  vibeTitle?: string;
  packages?: ProductPackageInput[];
  itinerary?: ProductItineraryInput;
  inclusionExclusionFaq?: ProductInclusionExclusionFaqInput;
  media?: ProductMediaInput;
  activityRatings?: Array<{ categoryId: string; stars: number }>;
}

type NormalizedProductInput = Omit<
  ProductProps,
  | 'id'
  | 'lifecycle'
  | 'createdBy'
  | 'updatedBy'
  | 'publishedBy'
  | 'publishedAt'
  | 'createdAt'
  | 'updatedAt'
  | 'packages'
  | 'itinerary'
  | 'inclusionExclusionFaq'
  | 'media'
> & {
  packages?: ProductPackage[];
  itinerary?: ProductItinerary;
  inclusionExclusionFaq?: ProductInclusionExclusionFaq;
  media?: ProductMedia;
};

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeText(
  value: unknown,
  maxLength: number,
  code: string,
  label: string,
  required = false,
): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if ((required && text.length < 1) || text.length > maxLength) {
    throw new DomainError(
      required
        ? `${label} is required (max ${maxLength} characters).`
        : `${label} must be ${maxLength} characters or fewer.`,
      code,
    );
  }
  return text;
}

function normalizeSlug(value: unknown, title: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  const slug = slugify(raw.length > 0 ? raw : title);
  if (slug.length < 2 || slug.length > 120) {
    throw new DomainError(
      'Slug must be 2 to 120 lowercase letters, numbers, and hyphens.',
      'PRODUCT_SLUG_INVALID',
    );
  }
  return slug;
}

function normalizeProductCode(value: unknown): { productCode: string; productCodeKey: string } {
  const productCode = typeof value === 'string' ? value.trim() : '';
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(productCode)) {
    throw new DomainError(
      'Product code must be 1 to 60 letters, numbers, hyphens, or underscores.',
      'PRODUCT_CODE_INVALID',
    );
  }
  return { productCode, productCodeKey: productCode.toUpperCase() };
}

function normalizeIdList(value: unknown, code: string, label: string, required = false): string[] {
  if (value === undefined || value === null) {
    if (required) throw new DomainError(`${label} is required.`, code);
    return [];
  }
  if (!Array.isArray(value)) {
    throw new DomainError(`${label} must be a list.`, code);
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const raw of value) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (id.length < 1 || id.length > 100) {
      throw new DomainError(`${label} is invalid.`, code);
    }
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  if (required && ids.length === 0) {
    throw new DomainError(`${label} is required.`, code);
  }
  if (ids.length > 100) {
    throw new DomainError(`${label} has too many entries.`, code);
  }
  return ids;
}

function normalizeRange(
  minValue: unknown,
  maxValue: unknown,
  minBound: number,
  maxBound: number,
  code: string,
  message: string,
): { min: number; max: number } {
  const min = typeof minValue === 'number' ? minValue : Number.NaN;
  const max = typeof maxValue === 'number' ? maxValue : Number.NaN;
  if (
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < minBound ||
    max > maxBound ||
    min > max
  ) {
    throw new DomainError(message, code);
  }
  return { min, max };
}

function normalizePackages(value: unknown): ProductPackage[] {
  if (!Array.isArray(value)) {
    throw new DomainError('Packages must be a list of package tiers.', 'PRODUCT_PACKAGES_INVALID');
  }
  const seen = new Set<ProductPackageTier>();
  const packages: ProductPackage[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') {
      throw new DomainError(
        'Choose a valid package tier (Budget, Standard, or Premium).',
        'PRODUCT_PACKAGE_TIER_INVALID',
      );
    }
    const record = raw as { tier?: unknown; displayName?: unknown };
    const tier = typeof record.tier === 'string' ? record.tier.trim().toLowerCase() : '';
    if (!PRODUCT_PACKAGE_TIERS.includes(tier as ProductPackageTier)) {
      throw new DomainError(
        'Choose a valid package tier (Budget, Standard, or Premium).',
        'PRODUCT_PACKAGE_TIER_INVALID',
      );
    }
    const packageTier = tier as ProductPackageTier;
    if (seen.has(packageTier)) {
      throw new DomainError(
        'Each package tier can only appear once.',
        'PRODUCT_PACKAGE_TIER_DUPLICATE',
      );
    }
    seen.add(packageTier);
    const label = PRODUCT_PACKAGE_TIER_LABELS[packageTier];
    let displayName = label;
    if (record.displayName !== undefined && record.displayName !== null) {
      displayName = typeof record.displayName === 'string' ? record.displayName.trim() : '';
    }
    if (displayName.length < 1 || displayName.length > 60) {
      throw new DomainError(
        'Package display name is required (max 60 characters).',
        'PRODUCT_PACKAGE_NAME_INVALID',
      );
    }
    packages.push({ tier: packageTier, displayName });
  }
  return packages.sort(
    (left, right) =>
      PRODUCT_PACKAGE_TIERS.indexOf(left.tier) - PRODUCT_PACKAGE_TIERS.indexOf(right.tier),
  );
}

function normalizeActivityRatings(value: unknown): ProductActivityRating[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new DomainError(
      'Activity category ratings must be a list.',
      'PRODUCT_ACTIVITY_RATING_INVALID',
    );
  }
  const seen = new Set<string>();
  const ratings: ProductActivityRating[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') {
      throw new DomainError(
        'Each activity category rating needs a category and 1 to 5 stars.',
        'PRODUCT_ACTIVITY_RATING_INVALID',
      );
    }
    const record = raw as { categoryId?: unknown; stars?: unknown };
    const categoryId = typeof record.categoryId === 'string' ? record.categoryId.trim() : '';
    const stars = typeof record.stars === 'number' ? record.stars : Number.NaN;
    if (
      categoryId.length < 1 ||
      categoryId.length > 100 ||
      !Number.isInteger(stars) ||
      stars < 1 ||
      stars > 5 ||
      seen.has(categoryId)
    ) {
      throw new DomainError(
        'Each activity category rating needs a unique category and 1 to 5 stars.',
        'PRODUCT_ACTIVITY_RATING_INVALID',
      );
    }
    seen.add(categoryId);
    ratings.push({ categoryId, stars });
  }
  if (ratings.length > 50) {
    throw new DomainError('Too many activity category ratings.', 'PRODUCT_ACTIVITY_RATING_INVALID');
  }
  return ratings;
}

function normalizeProductInput(input: ProductInput): NormalizedProductInput {
  const title = normalizeText(input.title, 160, 'PRODUCT_TITLE_INVALID', 'Title', true);
  if (title.length < 2) {
    throw new DomainError('Title must be between 2 and 160 characters.', 'PRODUCT_TITLE_INVALID');
  }
  const slug = normalizeSlug(input.slug, title);

  const operatedBy = typeof input.operatedBy === 'string' ? input.operatedBy.trim() : '';
  if (!PRODUCT_OPERATED_BY.includes(operatedBy as ProductOperatedBy)) {
    throw new DomainError('Choose how the product is operated.', 'PRODUCT_OPERATED_BY_INVALID');
  }
  let dmcName = '';
  let productLink = '';
  if (operatedBy === 'dmc') {
    dmcName = normalizeText(input.dmcName, 120, 'PRODUCT_DMC_NAME_INVALID', 'DMC name', true);
    productLink = normalizeText(
      input.productLink,
      500,
      'PRODUCT_DMC_LINK_INVALID',
      'Product link',
      true,
    );
    if (!isHttpUrl(productLink)) {
      throw new DomainError(
        'Product link must be a valid http(s) URL.',
        'PRODUCT_DMC_LINK_INVALID',
      );
    }
  }

  const visibility = typeof input.visibility === 'string' ? input.visibility.trim() : '';
  if (!PRODUCT_VISIBILITIES.includes(visibility as ProductVisibility)) {
    throw new DomainError('Choose a valid visibility.', 'PRODUCT_VISIBILITY_INVALID');
  }

  const productType = typeof input.productType === 'string' ? input.productType.trim() : '';
  if (!PRODUCT_TYPES.includes(productType as ProductType)) {
    throw new DomainError('Choose a product type.', 'PRODUCT_TYPE_INVALID');
  }
  const departureMode: ProductDepartureMode =
    productType === 'community' ? 'fixed_dates' : 'on_request';

  const destinationIds = normalizeIdList(
    input.destinationIds,
    'PRODUCT_DESTINATION_INVALID',
    'Destinations',
    true,
  );
  const primaryDestinationId =
    typeof input.primaryDestinationId === 'string' ? input.primaryDestinationId.trim() : '';
  if (!primaryDestinationId) {
    throw new DomainError('Select a primary destination.', 'PRODUCT_PRIMARY_DESTINATION_REQUIRED');
  }
  if (!destinationIds.includes(primaryDestinationId)) {
    throw new DomainError(
      'Primary destination must be one of the selected destinations.',
      'PRODUCT_PRIMARY_DESTINATION_INVALID',
    );
  }

  const startPoint = normalizeText(
    input.startPoint,
    160,
    'PRODUCT_START_POINT_INVALID',
    'Start point',
  );
  const endPoint = normalizeText(input.endPoint, 160, 'PRODUCT_END_POINT_INVALID', 'End point');

  const age = normalizeRange(
    input.minAge,
    input.maxAge,
    0,
    120,
    'PRODUCT_AGE_RANGE_INVALID',
    'Age range must be whole years from 0 to 120 with minimum not greater than maximum.',
  );
  const groupSize = normalizeRange(
    input.minGroupSize,
    input.maxGroupSize,
    1,
    1000,
    'PRODUCT_GROUP_SIZE_INVALID',
    'Group size must be whole persons from 1 to 1000 with minimum not greater than maximum.',
  );

  const womenOnly = input.womenOnly ?? false;
  if (typeof womenOnly !== 'boolean') {
    throw new DomainError('Women only must be true or false.', 'PRODUCT_WOMEN_ONLY_INVALID');
  }

  let eventActivityId: string | null = null;
  if (input.eventActivityId !== undefined && input.eventActivityId !== null) {
    const trimmed = typeof input.eventActivityId === 'string' ? input.eventActivityId.trim() : '';
    if (trimmed.length > 100) {
      throw new DomainError('Choose a valid event activity.', 'PRODUCT_EVENT_ACTIVITY_INVALID');
    }
    eventActivityId = trimmed.length > 0 ? trimmed : null;
  }

  const audienceIds = normalizeIdList(
    input.audienceIds,
    'PRODUCT_AUDIENCE_INVALID',
    'Audience options',
  );
  const themeIds = normalizeIdList(input.themeIds, 'PRODUCT_THEME_INVALID', 'Product themes');
  const metaTitle = normalizeText(input.metaTitle, 160, 'PRODUCT_META_TITLE_INVALID', 'Meta title');
  const metaDescription = normalizeText(
    input.metaDescription,
    320,
    'PRODUCT_META_DESCRIPTION_INVALID',
    'Meta description',
  );
  const vibeTitle =
    input.vibeTitle === undefined
      ? DEFAULT_VIBE_TITLE
      : normalizeText(input.vibeTitle, 160, 'PRODUCT_VIBE_TITLE_INVALID', 'Vibe title', true);

  const packages = input.packages === undefined ? undefined : normalizePackages(input.packages);
  const itinerary =
    input.itinerary === undefined ? undefined : normalizeProductItinerary(input.itinerary);
  const inclusionExclusionFaq =
    input.inclusionExclusionFaq === undefined
      ? undefined
      : normalizeProductInclusionExclusionFaq(input.inclusionExclusionFaq);
  const media = input.media === undefined ? undefined : normalizeProductMedia(input.media);

  const productCodeData = normalizeProductCode(input.productCode);
  const activityRatings = normalizeActivityRatings(input.activityRatings);

  return {
    title,
    slug,
    operatedBy: operatedBy as ProductOperatedBy,
    dmcName,
    productLink,
    visibility: visibility as ProductVisibility,
    productCode: productCodeData.productCode,
    productCodeKey: productCodeData.productCodeKey,
    productType: productType as ProductType,
    departureMode,
    destinationIds,
    primaryDestinationId,
    startPoint,
    endPoint,
    minAge: age.min,
    maxAge: age.max,
    minGroupSize: groupSize.min,
    maxGroupSize: groupSize.max,
    womenOnly,
    eventActivityId,
    audienceIds,
    themeIds,
    metaTitle,
    metaDescription,
    vibeTitle,
    packages,
    itinerary,
    inclusionExclusionFaq,
    media,
    activityRatings,
  };
}

export class Product {
  private constructor(private readonly props: ProductProps) {}

  static create(input: ProductInput, actorId: string): Product {
    const normalized = normalizeProductInput(input);
    const { packages, itinerary, inclusionExclusionFaq, media, ...fields } = normalized;
    const now = new Date().toISOString();
    return new Product({
      id: '',
      ...fields,
      packages: packages ?? [],
      itinerary: itinerary ?? null,
      inclusionExclusionFaq: inclusionExclusionFaq ?? null,
      media: media ?? null,
      lifecycle: 'draft',
      createdBy: actorId,
      updatedBy: actorId,
      publishedBy: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static update(existing: ProductProps, input: ProductInput, actorId: string): Product {
    const normalized = normalizeProductInput(input);
    const { packages, itinerary, inclusionExclusionFaq, media, ...fields } = normalized;
    return new Product({
      ...existing,
      ...fields,
      packages: packages ?? existing.packages,
      itinerary: itinerary ?? existing.itinerary,
      inclusionExclusionFaq: inclusionExclusionFaq ?? existing.inclusionExclusionFaq,
      media: media ?? existing.media,
      lifecycle: existing.lifecycle,
      createdBy: existing.createdBy,
      updatedBy: actorId,
      publishedBy: existing.publishedBy,
      publishedAt: existing.publishedAt,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });
  }

  static updatePackages(existing: ProductProps, packagesInput: unknown, actorId: string): Product {
    const packages = normalizePackages(packagesInput);
    return new Product({
      ...existing,
      packages,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    });
  }

  static updateItinerary(
    existing: ProductProps,
    itineraryInput: unknown,
    actorId: string,
  ): Product {
    const itinerary = normalizeProductItinerary(itineraryInput);
    return new Product({
      ...existing,
      itinerary,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    });
  }

  static updateInclusionExclusionFaq(
    existing: ProductProps,
    input: unknown,
    actorId: string,
  ): Product {
    const inclusionExclusionFaq = normalizeProductInclusionExclusionFaq(input);
    return new Product({
      ...existing,
      inclusionExclusionFaq,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    });
  }

  static updateMedia(existing: ProductProps, mediaInput: unknown, actorId: string): Product {
    const media = normalizeProductMedia(mediaInput);
    return new Product({
      ...existing,
      media,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    });
  }

  static saveDraft(existing: ProductProps, actorId: string): Product {
    if (existing.lifecycle === 'published') {
      throw new DomainError(
        'Published products cannot be saved as a draft.',
        'PRODUCT_LIFECYCLE_INVALID',
      );
    }
    return new Product({
      ...existing,
      updatedBy: actorId,
      updatedAt: new Date().toISOString(),
    });
  }

  static publish(existing: ProductProps, actorId: string): Product {
    if (existing.lifecycle === 'published') {
      throw new DomainError('Product is already published.', 'PRODUCT_LIFECYCLE_INVALID');
    }
    const checklist = evaluateProductPublishingChecks(existing);
    const firstFailed = checklist.checks.find((check) => !check.passed);
    if (firstFailed) {
      throw new DomainError(
        firstFailed.message,
        PRODUCT_PUBLISHING_CHECK_ERROR_CODES[firstFailed.key],
      );
    }
    const now = new Date().toISOString();
    return new Product({
      ...existing,
      lifecycle: 'published',
      publishedBy: actorId,
      publishedAt: now,
      updatedBy: actorId,
      updatedAt: now,
    });
  }

  static restore(props: ProductProps): Product {
    return new Product({
      ...props,
      destinationIds: [...props.destinationIds],
      audienceIds: [...props.audienceIds],
      themeIds: [...props.themeIds],
      packages: props.packages.map((pkg) => ({ ...pkg })),
      itinerary: props.itinerary ? cloneProductItinerary(props.itinerary) : null,
      inclusionExclusionFaq: props.inclusionExclusionFaq
        ? cloneProductInclusionExclusionFaq(props.inclusionExclusionFaq)
        : null,
      media: props.media ? cloneProductMedia(props.media) : null,
      activityRatings: props.activityRatings.map((rating) => ({ ...rating })),
    });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): ProductProps {
    return {
      ...this.props,
      destinationIds: [...this.props.destinationIds],
      audienceIds: [...this.props.audienceIds],
      themeIds: [...this.props.themeIds],
      packages: this.props.packages.map((pkg) => ({ ...pkg })),
      itinerary: this.props.itinerary ? cloneProductItinerary(this.props.itinerary) : null,
      inclusionExclusionFaq: this.props.inclusionExclusionFaq
        ? cloneProductInclusionExclusionFaq(this.props.inclusionExclusionFaq)
        : null,
      media: this.props.media ? cloneProductMedia(this.props.media) : null,
      activityRatings: this.props.activityRatings.map((rating) => ({ ...rating })),
    };
  }
}
