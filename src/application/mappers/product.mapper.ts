import { PRODUCT_SLUG_PREFIX, type Product } from '../../domain/entities/product.entity.js';
import type { ProductPackageTier } from '../../domain/entities/product.entity.js';
import type {
  ProductItineraryDay,
  ProductItineraryTierContent,
} from '../../domain/entities/product-itinerary.entity.js';
import { cloneProductInclusionExclusionFaq } from '../../domain/entities/product-inclusion-exclusion-faq.entity.js';
import type {
  ProductMedia,
  ProductMediaViewportContent,
} from '../../domain/entities/product-media.entity.js';
import type { MediaType } from '../../domain/entities/media-asset.entity.js';
import type { ProductPublishingChecklist } from '../../domain/entities/product-publishing.entity.js';
import type { ProductAudience, ProductTheme } from '../../domain/entities/product-option.entity.js';
import type {
  ProductDTO,
  ProductItineraryDayDTO,
  ProductItineraryDTO,
  ProductItineraryTierDTO,
  ProductMediaAssetDTO,
  ProductMediaDTO,
  ProductMediaViewportDTO,
  ProductOptionDTO,
  ProductOptionRefDTO,
  ProductPublishingChecklistDTO,
} from '../dtos/product.dto.js';

export interface ProductLookup {
  destinations: Map<string, string>;
  stays: Map<
    string,
    {
      name: string;
      destination: string;
      location: string;
      starRating: number;
      typeName: string;
    }
  >;
  activities: Map<
    string,
    { name: string; destination: string; durationMinutes: number; categoryName: string }
  >;
  audiences: Map<string, string>;
  themes: Map<string, string>;
  activityCategories: Map<string, string>;
  mediaAssets: Map<string, ProductMediaAssetDTO>;
}

export function emptyProductLookup(): ProductLookup {
  return {
    destinations: new Map(),
    stays: new Map(),
    activities: new Map(),
    audiences: new Map(),
    themes: new Map(),
    activityCategories: new Map(),
    mediaAssets: new Map(),
  };
}

export function toProductOptionDTO(option: ProductAudience | ProductTheme): ProductOptionDTO {
  const props = option.toProps();
  return { id: props.id, name: props.name, sortOrder: props.sortOrder };
}

function toOptionRefs(ids: string[], names: Map<string, string>): ProductOptionRefDTO[] {
  return ids.map((id) => ({ id, name: names.get(id) ?? id }));
}

function toItineraryTierDTO(
  tier: ProductItineraryTierContent,
  lookup: ProductLookup,
): ProductItineraryTierDTO {
  return {
    items: tier.items.map((item) => {
      switch (item.type) {
        case 'stay': {
          const stay = lookup.stays.get(item.stayId);
          return {
            type: 'stay',
            stayId: item.stayId,
            name: stay?.name ?? item.stayId,
            destination: stay?.destination ?? '',
            location: stay?.location ?? '',
            starRating: stay?.starRating ?? 0,
            typeName: stay?.typeName ?? '',
          };
        }
        case 'transfer':
          return {
            type: 'transfer',
            startDestinationId: item.startDestinationId,
            startDestinationName:
              lookup.destinations.get(item.startDestinationId) ?? item.startDestinationId,
            startName: item.startName,
            endDestinationId: item.endDestinationId,
            endDestinationName:
              lookup.destinations.get(item.endDestinationId) ?? item.endDestinationId,
            endName: item.endName,
            mode: item.mode,
          };
        case 'activity': {
          const activity = lookup.activities.get(item.activityId);
          return {
            type: 'activity',
            activityId: item.activityId,
            leisure: item.leisure,
            name: activity?.name ?? item.activityId,
            destination: activity?.destination ?? '',
            categoryName: activity?.categoryName ?? '',
            durationMinutes: activity?.durationMinutes ?? 0,
          };
        }
        case 'note':
          return { type: 'note', note: item.note };
        case 'meals':
          return { type: 'meals', meals: [...item.meals] };
      }
    }),
  };
}

function toItineraryDayDTO(
  day: ProductItineraryDay,
  lookup: ProductLookup,
): ProductItineraryDayDTO {
  const key =
    day.kind === 'start' ? 'start-day' : day.kind === 'end' ? 'end-day' : `day-${day.dayNumber}`;
  const tiers: Record<ProductPackageTier, ProductItineraryTierDTO> = {
    budget: toItineraryTierDTO(day.tiers.budget, lookup),
    standard: toItineraryTierDTO(day.tiers.standard, lookup),
    premium: toItineraryTierDTO(day.tiers.premium, lookup),
  };
  return {
    key,
    kind: day.kind,
    dayNumber: day.dayNumber,
    title: day.title,
    overnightDestinationId: day.overnightDestinationId,
    overnightDestinationName: day.overnightDestinationId
      ? (lookup.destinations.get(day.overnightDestinationId) ?? day.overnightDestinationId)
      : null,
    description: day.description,
    tiers,
  };
}

function toItineraryDTO(product: Product, lookup: ProductLookup): ProductItineraryDTO | null {
  const itinerary = product.toProps().itinerary;
  if (!itinerary) return null;
  return {
    startEndType: itinerary.startEndType,
    days: itinerary.days.map((day) => toItineraryDayDTO(day, lookup)),
  };
}

function toMediaAssetDTO(
  lookup: ProductLookup,
  id: string,
  fallbackType: MediaType = 'image',
): ProductMediaAssetDTO {
  const asset = lookup.mediaAssets.get(id);
  if (asset) return { ...asset };
  return {
    id,
    url: '',
    mediaType: fallbackType,
    mimeType: '',
    title: 'Unavailable media',
    alt: '',
    width: null,
    height: null,
    durationSeconds: null,
  };
}

function toMediaViewportDTO(
  viewport: ProductMediaViewportContent,
  lookup: ProductLookup,
): ProductMediaViewportDTO {
  return {
    items: viewport.items.map((id) => toMediaAssetDTO(lookup, id, 'image')),
    cover: viewport.cover
      ? {
          type: viewport.cover.type,
          mediaIds: [...viewport.cover.mediaIds],
          items: viewport.cover.mediaIds.map((id) =>
            toMediaAssetDTO(lookup, id, viewport.cover?.type === 'video' ? 'video' : 'image'),
          ),
        }
      : null,
  };
}

function toMediaDTO(media: ProductMedia, lookup: ProductLookup): ProductMediaDTO {
  return {
    desktop: toMediaViewportDTO(media.desktop, lookup),
    mobile: toMediaViewportDTO(media.mobile, lookup),
  };
}

export function toProductPublishingChecklistDTO(
  checklist: ProductPublishingChecklist,
): ProductPublishingChecklistDTO {
  return {
    ready: checklist.ready,
    passed: checklist.passed,
    total: checklist.total,
    checks: checklist.checks.map((check) => ({ ...check })),
  };
}

export function toProductDTO(product: Product, lookup: ProductLookup): ProductDTO {
  const props = product.toProps();
  return {
    id: props.id,
    title: props.title,
    slug: props.slug,
    tripUrl: `https://${PRODUCT_SLUG_PREFIX}${props.slug}`,
    operatedBy: props.operatedBy,
    dmcName: props.dmcName,
    productLink: props.productLink,
    visibility: props.visibility,
    lifecycle: props.lifecycle,
    productCode: props.productCode,
    productType: props.productType,
    departureMode: props.departureMode,
    destinationIds: props.destinationIds,
    destinations: props.destinationIds.map((id) => ({
      id,
      name: lookup.destinations.get(id) ?? id,
      isPrimary: id === props.primaryDestinationId,
    })),
    primaryDestinationId: props.primaryDestinationId,
    startPoint: props.startPoint,
    endPoint: props.endPoint,
    minAge: props.minAge,
    maxAge: props.maxAge,
    minGroupSize: props.minGroupSize,
    maxGroupSize: props.maxGroupSize,
    womenOnly: props.womenOnly,
    eventActivityId: props.eventActivityId,
    eventActivityName: props.eventActivityId
      ? (lookup.activities.get(props.eventActivityId)?.name ?? null)
      : null,
    audienceIds: props.audienceIds,
    audiences: toOptionRefs(props.audienceIds, lookup.audiences),
    themeIds: props.themeIds,
    themes: toOptionRefs(props.themeIds, lookup.themes),
    metaTitle: props.metaTitle,
    metaDescription: props.metaDescription,
    vibeTitle: props.vibeTitle,
    packages: props.packages.map((pkg) => ({ ...pkg })),
    itinerary: toItineraryDTO(product, lookup),
    inclusionExclusionFaq: props.inclusionExclusionFaq
      ? cloneProductInclusionExclusionFaq(props.inclusionExclusionFaq)
      : null,
    media: props.media ? toMediaDTO(props.media, lookup) : null,
    activityRatings: props.activityRatings.map((rating) => ({
      categoryId: rating.categoryId,
      categoryName: lookup.activityCategories.get(rating.categoryId) ?? rating.categoryId,
      stars: rating.stars,
    })),
    createdBy: props.createdBy,
    updatedBy: props.updatedBy,
    publishedBy: props.publishedBy,
    publishedAt: props.publishedAt,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
