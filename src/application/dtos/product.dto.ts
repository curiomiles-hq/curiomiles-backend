import type {
  ProductDepartureMode,
  ProductLifecycle,
  ProductOperatedBy,
  ProductPackage,
  ProductPackageTier,
  ProductType,
  ProductVisibility,
} from '../../domain/entities/product.entity.js';
import type { ProductInclusionExclusionFaq } from '../../domain/entities/product-inclusion-exclusion-faq.entity.js';
import type { ProductMediaCoverType } from '../../domain/entities/product-media.entity.js';
import type {
  ProductPublishingCheckKey,
  ProductPublishingCheckStep,
} from '../../domain/entities/product-publishing.entity.js';
import type { MediaType } from '../../domain/entities/media-asset.entity.js';
import type {
  ProductItineraryDayKind,
  ProductItineraryStartEndType,
  ProductMealType,
  ProductTransferMode,
} from '../../domain/entities/product-itinerary.entity.js';

export interface ProductOptionDTO {
  id: string;
  name: string;
  sortOrder: number;
}

export interface ProductOptionRefDTO {
  id: string;
  name: string;
}

export interface ProductDestinationRefDTO {
  id: string;
  name: string;
  isPrimary: boolean;
}

export interface ProductActivityRatingDTO {
  categoryId: string;
  categoryName: string;
  stars: number;
}

export interface ProductItineraryStayItemDTO {
  type: 'stay';
  stayId: string;
  name: string;
  destination: string;
  location: string;
  starRating: number;
  typeName: string;
}

export interface ProductItineraryTransferItemDTO {
  type: 'transfer';
  startDestinationId: string;
  startDestinationName: string;
  startName: string;
  endDestinationId: string;
  endDestinationName: string;
  endName: string;
  mode: ProductTransferMode;
}

export interface ProductItineraryActivityItemDTO {
  type: 'activity';
  activityId: string;
  leisure: boolean;
  name: string;
  destination: string;
  categoryName: string;
  durationMinutes: number;
}

export interface ProductItineraryNoteItemDTO {
  type: 'note';
  note: string;
}

export interface ProductItineraryMealsItemDTO {
  type: 'meals';
  meals: ProductMealType[];
}

export type ProductItineraryItemDTO =
  | ProductItineraryStayItemDTO
  | ProductItineraryTransferItemDTO
  | ProductItineraryActivityItemDTO
  | ProductItineraryNoteItemDTO
  | ProductItineraryMealsItemDTO;

export interface ProductItineraryTierDTO {
  items: ProductItineraryItemDTO[];
}

export interface ProductItineraryDayDTO {
  key: string;
  kind: ProductItineraryDayKind;
  dayNumber: number | null;
  title: string;
  overnightDestinationId: string | null;
  overnightDestinationName: string | null;
  description: string;
  tiers: Record<ProductPackageTier, ProductItineraryTierDTO>;
}

export interface ProductItineraryDTO {
  startEndType: ProductItineraryStartEndType;
  days: ProductItineraryDayDTO[];
}

export interface ProductMediaAssetDTO {
  id: string;
  url: string;
  mediaType: MediaType;
  mimeType: string;
  title: string;
  alt: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}

export interface ProductMediaCoverDTO {
  type: ProductMediaCoverType;
  mediaIds: string[];
  items: ProductMediaAssetDTO[];
}

export interface ProductMediaViewportDTO {
  items: ProductMediaAssetDTO[];
  cover: ProductMediaCoverDTO | null;
}

export interface ProductMediaDTO {
  desktop: ProductMediaViewportDTO;
  mobile: ProductMediaViewportDTO;
}

export interface ProductPublishingCheckDTO {
  key: ProductPublishingCheckKey;
  label: string;
  step: ProductPublishingCheckStep;
  passed: boolean;
  message: string;
}

export interface ProductPublishingChecklistDTO {
  ready: boolean;
  passed: number;
  total: number;
  checks: ProductPublishingCheckDTO[];
}

export interface ProductDTO {
  id: string;
  title: string;
  slug: string;
  tripUrl: string;
  operatedBy: ProductOperatedBy;
  dmcName: string;
  productLink: string;
  visibility: ProductVisibility;
  lifecycle: ProductLifecycle;
  productCode: string;
  productType: ProductType;
  departureMode: ProductDepartureMode;
  destinationIds: string[];
  destinations: ProductDestinationRefDTO[];
  primaryDestinationId: string;
  startPoint: string;
  endPoint: string;
  minAge: number;
  maxAge: number;
  minGroupSize: number;
  maxGroupSize: number;
  womenOnly: boolean;
  eventActivityId: string | null;
  eventActivityName: string | null;
  audienceIds: string[];
  audiences: ProductOptionRefDTO[];
  themeIds: string[];
  themes: ProductOptionRefDTO[];
  metaTitle: string;
  metaDescription: string;
  vibeTitle: string;
  packages: ProductPackage[];
  itinerary: ProductItineraryDTO | null;
  inclusionExclusionFaq: ProductInclusionExclusionFaq | null;
  media: ProductMediaDTO | null;
  activityRatings: ProductActivityRatingDTO[];
  createdBy: string;
  updatedBy: string;
  publishedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductListMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductListDTO {
  items: ProductDTO[];
  meta: ProductListMetaDTO;
}
