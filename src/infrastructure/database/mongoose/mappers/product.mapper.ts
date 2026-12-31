import {
  Product,
  type ProductActivityRating,
  type ProductPackage,
  type ProductDepartureMode,
  type ProductLifecycle,
  type ProductOperatedBy,
  type ProductType,
  type ProductVisibility,
} from '../../../../domain/entities/product.entity.js';
import type {
  ProductItinerary,
  ProductItineraryItem,
  ProductItineraryTierContent,
} from '../../../../domain/entities/product-itinerary.entity.js';
import type {
  ProductFaqSection,
  ProductInclusionContent,
  ProductInclusionExclusionFaq,
  ProductInclusionSection,
} from '../../../../domain/entities/product-inclusion-exclusion-faq.entity.js';
import type {
  ProductMedia,
  ProductMediaCover,
  ProductMediaViewportContent,
} from '../../../../domain/entities/product-media.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface ProductRecord {
  _id: MongooseId;
  title: string;
  slug: string;
  operatedBy: ProductOperatedBy;
  dmcName?: string;
  productLink?: string;
  visibility: ProductVisibility;
  lifecycle: ProductLifecycle;
  productCode: string;
  productCodeKey: string;
  productType: ProductType;
  departureMode: ProductDepartureMode;
  destinationIds?: string[];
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
  packages?: ProductPackage[];
  itinerary?: ProductItinerary | null;
  inclusionExclusionFaq?: ProductInclusionExclusionFaq | null;
  media?: ProductMedia | null;
  activityRatings?: ProductActivityRating[];
  createdBy: string;
  updatedBy: string;
  publishedBy?: string | null;
  publishedAt?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

function toIso(value: Date | string | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function toItineraryItem(item: ProductItineraryItem): ProductItineraryItem {
  switch (item.type) {
    case 'stay':
      return { type: 'stay', stayId: item.stayId ?? '' };
    case 'transfer':
      return {
        type: 'transfer',
        startDestinationId: item.startDestinationId ?? '',
        startName: item.startName ?? '',
        endDestinationId: item.endDestinationId ?? '',
        endName: item.endName ?? '',
        mode: item.mode,
      };
    case 'activity':
      return {
        type: 'activity',
        activityId: item.activityId ?? '',
        leisure: Boolean(item.leisure ?? false),
      };
    case 'note':
      return { type: 'note', note: item.note ?? '' };
    case 'meals':
      return { type: 'meals', meals: [...(item.meals ?? [])] };
  }
}

function toTierContent(
  content: ProductItineraryTierContent | undefined,
): ProductItineraryTierContent {
  return { items: (content?.items ?? []).map(toItineraryItem) };
}

function toItinerary(record: ProductItinerary | null | undefined): ProductItinerary | null {
  if (!record) return null;
  return {
    startEndType: record.startEndType,
    days: (record.days ?? []).map((day) => ({
      kind: day.kind,
      dayNumber: day.dayNumber ?? null,
      title: day.title,
      overnightDestinationId: day.overnightDestinationId ?? null,
      description: day.description ?? '',
      tiers: {
        budget: toTierContent(day.tiers?.budget),
        standard: toTierContent(day.tiers?.standard),
        premium: toTierContent(day.tiers?.premium),
      },
    })),
  };
}

function toInclusionContent(content: ProductInclusionContent | undefined): ProductInclusionContent {
  return {
    items: [...(content?.items ?? [])],
    specialNotes: (content?.specialNotes ?? []).map((note) => ({
      heading: note.heading,
      summary: note.summary,
    })),
  };
}

function toInclusionSection(section: ProductInclusionSection | undefined): ProductInclusionSection {
  return {
    sameForAll: Boolean(section?.sameForAll),
    tiers: {
      budget: toInclusionContent(section?.tiers?.budget),
      standard: toInclusionContent(section?.tiers?.standard),
      premium: toInclusionContent(section?.tiers?.premium),
    },
  };
}

function toFaqSection(section: ProductFaqSection | undefined): ProductFaqSection {
  return {
    sameForAll: Boolean(section?.sameForAll),
    tiers: {
      budget: (section?.tiers?.budget ?? []).map((faq) => ({ ...faq })),
      standard: (section?.tiers?.standard ?? []).map((faq) => ({ ...faq })),
      premium: (section?.tiers?.premium ?? []).map((faq) => ({ ...faq })),
    },
  };
}

function toInclusionExclusionFaq(
  record: ProductInclusionExclusionFaq | null | undefined,
): ProductInclusionExclusionFaq | null {
  if (!record) return null;
  return {
    inclusions: toInclusionSection(record.inclusions),
    exclusions: toInclusionSection(record.exclusions),
    faqs: toFaqSection(record.faqs),
  };
}

function toMediaCover(cover: ProductMediaCover | null | undefined): ProductMediaCover | null {
  if (!cover) return null;
  return { type: cover.type, mediaIds: [...(cover.mediaIds ?? [])] };
}

function toMediaViewport(
  viewport: ProductMediaViewportContent | undefined,
): ProductMediaViewportContent {
  return {
    items: [...(viewport?.items ?? [])],
    cover: toMediaCover(viewport?.cover),
  };
}

function toMedia(record: ProductMedia | null | undefined): ProductMedia | null {
  if (!record) return null;
  return {
    desktop: toMediaViewport(record.desktop),
    mobile: toMediaViewport(record.mobile),
  };
}

export function toProductEntity(record: ProductRecord): Product {
  return Product.restore({
    id: toIdString(record._id),
    title: record.title,
    slug: record.slug,
    operatedBy: record.operatedBy,
    dmcName: record.dmcName ?? '',
    productLink: record.productLink ?? '',
    visibility: record.visibility,
    lifecycle: record.lifecycle,
    productCode: record.productCode,
    productCodeKey: record.productCodeKey,
    productType: record.productType,
    departureMode: record.departureMode,
    destinationIds: record.destinationIds ?? [],
    primaryDestinationId: record.primaryDestinationId,
    startPoint: record.startPoint ?? '',
    endPoint: record.endPoint ?? '',
    minAge: record.minAge,
    maxAge: record.maxAge,
    minGroupSize: record.minGroupSize,
    maxGroupSize: record.maxGroupSize,
    womenOnly: record.womenOnly ?? false,
    eventActivityId: record.eventActivityId ?? null,
    audienceIds: record.audienceIds ?? [],
    themeIds: record.themeIds ?? [],
    metaTitle: record.metaTitle ?? '',
    metaDescription: record.metaDescription ?? '',
    vibeTitle: record.vibeTitle ?? 'Is this trip for me?',
    packages: (record.packages ?? []).map((pkg) => ({ ...pkg })),
    itinerary: toItinerary(record.itinerary),
    inclusionExclusionFaq: toInclusionExclusionFaq(record.inclusionExclusionFaq),
    media: toMedia(record.media),
    activityRatings: (record.activityRatings ?? []).map((rating) => ({
      categoryId: rating.categoryId,
      stars: rating.stars,
    })),
    createdBy: record.createdBy,
    updatedBy: record.updatedBy,
    publishedBy: record.publishedBy ?? null,
    publishedAt: record.publishedAt ?? null,
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt),
  });
}
