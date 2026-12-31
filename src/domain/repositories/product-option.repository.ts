import type { ProductAudience, ProductTheme } from '../entities/product-option.entity.js';

export interface ProductAudienceRepository {
  list(): Promise<ProductAudience[]>;
  findById(id: string): Promise<ProductAudience | null>;
  findByIds(ids: string[]): Promise<ProductAudience[]>;
  findByNameKey(nameKey: string): Promise<ProductAudience | null>;
  save(audience: ProductAudience): Promise<ProductAudience>;
}

export interface ProductThemeRepository {
  list(): Promise<ProductTheme[]>;
  findById(id: string): Promise<ProductTheme | null>;
  findByIds(ids: string[]): Promise<ProductTheme[]>;
  findByNameKey(nameKey: string): Promise<ProductTheme | null>;
  save(theme: ProductTheme): Promise<ProductTheme>;
}
