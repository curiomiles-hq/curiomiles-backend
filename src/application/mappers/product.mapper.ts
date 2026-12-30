import { PRODUCT_SLUG_PREFIX, type Product } from '../../domain/entities/product.entity.js';
import type { ProductAudience, ProductTheme } from '../../domain/entities/product-option.entity.js';
import type { ProductDTO, ProductOptionDTO, ProductOptionRefDTO } from '../dtos/product.dto.js';

export interface ProductLookup {
  destinations: Map<string, string>;
  activities: Map<string, string>;
  audiences: Map<string, string>;
  themes: Map<string, string>;
  activityCategories: Map<string, string>;
}

export function emptyProductLookup(): ProductLookup {
  return {
    destinations: new Map(),
    activities: new Map(),
    audiences: new Map(),
    themes: new Map(),
    activityCategories: new Map(),
  };
}

export function toProductOptionDTO(option: ProductAudience | ProductTheme): ProductOptionDTO {
  const props = option.toProps();
  return { id: props.id, name: props.name, sortOrder: props.sortOrder };
}

function toOptionRefs(ids: string[], names: Map<string, string>): ProductOptionRefDTO[] {
  return ids.map((id) => ({ id, name: names.get(id) ?? id }));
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
      ? (lookup.activities.get(props.eventActivityId) ?? null)
      : null,
    audienceIds: props.audienceIds,
    audiences: toOptionRefs(props.audienceIds, lookup.audiences),
    themeIds: props.themeIds,
    themes: toOptionRefs(props.themeIds, lookup.themes),
    metaTitle: props.metaTitle,
    metaDescription: props.metaDescription,
    vibeTitle: props.vibeTitle,
    packages: props.packages.map((pkg) => ({ ...pkg })),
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
