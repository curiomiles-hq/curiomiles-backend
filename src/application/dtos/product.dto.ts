import type {
  ProductDepartureMode,
  ProductLifecycle,
  ProductOperatedBy,
  ProductPackage,
  ProductType,
  ProductVisibility,
} from '../../domain/entities/product.entity.js';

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
