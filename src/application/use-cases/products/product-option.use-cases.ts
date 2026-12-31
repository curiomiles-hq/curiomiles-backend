import { ProductAudience, ProductTheme } from '../../../domain/entities/product-option.entity.js';
import type {
  ProductAudienceRepository,
  ProductThemeRepository,
} from '../../../domain/repositories/product-option.repository.js';
import type { ProductOptionDTO } from '../../dtos/product.dto.js';
import { ConflictError } from '../../errors/application.error.js';
import { toProductOptionDTO } from '../../mappers/product.mapper.js';

export const DEFAULT_PRODUCT_AUDIENCES = ['Solo', 'Friends', 'Family', 'Couple'];
export const DEFAULT_PRODUCT_THEMES = [
  'Weekend Getaways',
  'Adventure',
  'Luxury',
  'Culture',
  'Festivals',
  'Wellness',
  'Romantic Escapes',
];

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

async function ensureDefaults<T>(
  repo: { list(): Promise<T[]>; save(option: T): Promise<T> },
  defaults: string[],
  create: (name: string, sortOrder: number) => T,
): Promise<T[]> {
  const existing = await repo.list();
  if (existing.length > 0) return existing;
  for (let index = 0; index < defaults.length; index += 1) {
    try {
      await repo.save(create(defaults[index] ?? '', index));
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }
  return repo.list();
}

export class ListProductAudiencesUseCase {
  constructor(private readonly audiences: ProductAudienceRepository) {}

  async execute(): Promise<ProductOptionDTO[]> {
    const audiences = await ensureDefaults(
      this.audiences,
      DEFAULT_PRODUCT_AUDIENCES,
      (name, sortOrder) => ProductAudience.create({ name, sortOrder }),
    );
    return audiences.map(toProductOptionDTO);
  }
}

export class CreateProductAudienceUseCase {
  constructor(private readonly audiences: ProductAudienceRepository) {}

  async execute(name: string): Promise<ProductOptionDTO> {
    const existing = await this.audiences.list();
    const sortOrder =
      existing.reduce((max, item) => Math.max(max, item.toProps().sortOrder), -1) + 1;
    const audience = ProductAudience.create({ name, sortOrder });
    const nameKey = audience.toProps().nameKey;
    if (await this.audiences.findByNameKey(nameKey)) {
      throw new ConflictError(
        'An audience with this name already exists.',
        'PRODUCT_AUDIENCE_NAME_TAKEN',
      );
    }
    try {
      return toProductOptionDTO(await this.audiences.save(audience));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'An audience with this name already exists.',
          'PRODUCT_AUDIENCE_NAME_TAKEN',
        );
      }
      throw error;
    }
  }
}

export class ListProductThemesUseCase {
  constructor(private readonly themes: ProductThemeRepository) {}

  async execute(): Promise<ProductOptionDTO[]> {
    const themes = await ensureDefaults(this.themes, DEFAULT_PRODUCT_THEMES, (name, sortOrder) =>
      ProductTheme.create({ name, sortOrder }),
    );
    return themes.map(toProductOptionDTO);
  }
}

export class CreateProductThemeUseCase {
  constructor(private readonly themes: ProductThemeRepository) {}

  async execute(name: string): Promise<ProductOptionDTO> {
    const existing = await this.themes.list();
    const sortOrder =
      existing.reduce((max, item) => Math.max(max, item.toProps().sortOrder), -1) + 1;
    const theme = ProductTheme.create({ name, sortOrder });
    const nameKey = theme.toProps().nameKey;
    if (await this.themes.findByNameKey(nameKey)) {
      throw new ConflictError('A theme with this name already exists.', 'PRODUCT_THEME_NAME_TAKEN');
    }
    try {
      return toProductOptionDTO(await this.themes.save(theme));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'A theme with this name already exists.',
          'PRODUCT_THEME_NAME_TAKEN',
        );
      }
      throw error;
    }
  }
}
