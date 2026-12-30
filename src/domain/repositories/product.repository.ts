import type {
  Product,
  ProductDepartureMode,
  ProductLifecycle,
  ProductOperatedBy,
  ProductType,
  ProductVisibility,
} from '../entities/product.entity.js';

export interface ProductListQuery {
  page: number;
  limit: number;
  q?: string;
  lifecycle?: ProductLifecycle;
  visibility?: ProductVisibility;
  operatedBy?: ProductOperatedBy;
  productType?: ProductType;
  departureMode?: ProductDepartureMode;
  destinationId?: string;
  audienceId?: string;
  themeId?: string;
}

export interface ProductListResult {
  items: Product[];
  total: number;
}

export interface ProductRepository {
  list(query: ProductListQuery): Promise<ProductListResult>;
  findById(id: string): Promise<Product | null>;
  findBySlug(slug: string): Promise<Product | null>;
  findByProductCodeKey(productCodeKey: string): Promise<Product | null>;
  save(product: Product): Promise<Product>;
}
