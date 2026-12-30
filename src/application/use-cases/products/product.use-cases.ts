import type { ActivityRepository } from '../../../domain/repositories/activity.repository.js';
import type { AuditLogRepository } from '../../../domain/repositories/audit-log.repository.js';
import type {
  ProductAudienceRepository,
  ProductThemeRepository,
} from '../../../domain/repositories/product-option.repository.js';
import type {
  ProductListQuery,
  ProductRepository,
} from '../../../domain/repositories/product.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { DestinationReferencePort } from '../../ports/destination-reference.port.js';
import type { ProductListDTO, ProductDTO } from '../../dtos/product.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toProductDTO, type ProductLookup } from '../../mappers/product.mapper.js';
import {
  Product,
  type ProductInput,
  type ProductProps,
} from '../../../domain/entities/product.entity.js';

export interface ProductDependencies {
  products: ProductRepository;
  audiences: ProductAudienceRepository;
  themes: ProductThemeRepository;
  destinationReferences: DestinationReferencePort;
  activities: ActivityRepository;
  supplyOptions: SupplyOptionRepository;
  auditLogs: AuditLogRepository;
}

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

async function buildLookup(products: Product[], deps: ProductDependencies): Promise<ProductLookup> {
  const propsList = products.map((product) => product.toProps());
  const destinationIds = uniqueIds(propsList.flatMap((props) => props.destinationIds));
  const activityIds = uniqueIds(propsList.map((props) => props.eventActivityId));
  const audienceIds = uniqueIds(propsList.flatMap((props) => props.audienceIds));
  const themeIds = uniqueIds(propsList.flatMap((props) => props.themeIds));
  const categoryIds = uniqueIds(
    propsList.flatMap((props) => props.activityRatings.map((rating) => rating.categoryId)),
  );

  const [destinationRefs, activities, audiences, themes, categories] = await Promise.all([
    destinationIds.length > 0 ? deps.destinationReferences.findByIds(destinationIds) : [],
    Promise.all(activityIds.map((id) => deps.activities.findById(id))),
    audienceIds.length > 0 ? deps.audiences.findByIds(audienceIds) : [],
    themeIds.length > 0 ? deps.themes.findByIds(themeIds) : [],
    categoryIds.length > 0 ? deps.supplyOptions.findByIds(categoryIds) : [],
  ]);

  const lookup: ProductLookup = {
    destinations: new Map(destinationRefs.map((ref) => [ref.id, ref.name])),
    activities: new Map(
      activities
        .filter((activity): activity is NonNullable<typeof activity> => activity !== null)
        .map((activity) => {
          const props = activity.toProps();
          return [props.id, props.name];
        }),
    ),
    audiences: new Map(audiences.map((item) => [item.toProps().id, item.toProps().name])),
    themes: new Map(themes.map((item) => [item.toProps().id, item.toProps().name])),
    activityCategories: new Map(
      categories
        .filter((option) => option.category === 'activity_category')
        .map((option) => [option.id, option.name]),
    ),
  };
  return lookup;
}

async function toDTOWithLookup(product: Product, deps: ProductDependencies): Promise<ProductDTO> {
  const lookup = await buildLookup([product], deps);
  return toProductDTO(product, lookup);
}

async function validateReferences(props: ProductProps, deps: ProductDependencies): Promise<void> {
  const destinationRefs =
    props.destinationIds.length > 0
      ? await deps.destinationReferences.findByIds(props.destinationIds)
      : [];
  const destinationSet = new Set(destinationRefs.map((ref) => ref.id));
  if (props.destinationIds.some((id) => !destinationSet.has(id))) {
    throw new ValidationError(
      'One or more selected destinations are invalid.',
      'PRODUCT_DESTINATION_INVALID',
    );
  }

  if (props.eventActivityId) {
    const activity = await deps.activities.findById(props.eventActivityId);
    if (!activity) {
      throw new ValidationError(
        'Choose a valid activity for the event.',
        'PRODUCT_EVENT_ACTIVITY_INVALID',
      );
    }
  }

  if (props.audienceIds.length > 0) {
    const audiences = await deps.audiences.findByIds(props.audienceIds);
    const audienceSet = new Set(audiences.map((item) => item.id));
    if (props.audienceIds.some((id) => !audienceSet.has(id))) {
      throw new ValidationError(
        'One or more selected audience options are invalid.',
        'PRODUCT_AUDIENCE_INVALID',
      );
    }
  }

  if (props.themeIds.length > 0) {
    const themes = await deps.themes.findByIds(props.themeIds);
    const themeSet = new Set(themes.map((item) => item.id));
    if (props.themeIds.some((id) => !themeSet.has(id))) {
      throw new ValidationError(
        'One or more selected themes are invalid.',
        'PRODUCT_THEME_INVALID',
      );
    }
  }

  const categoryIds = props.activityRatings.map((rating) => rating.categoryId);
  if (categoryIds.length > 0) {
    const options = await deps.supplyOptions.findByIds(categoryIds);
    const validIds = new Set(
      options
        .filter((option) => option.category === 'activity_category')
        .map((option) => option.id),
    );
    if (categoryIds.some((id) => !validIds.has(id))) {
      throw new ValidationError(
        'One or more activity categories are invalid.',
        'PRODUCT_ACTIVITY_CATEGORY_INVALID',
      );
    }
  }
}

async function assertUniqueFields(
  props: ProductProps,
  deps: ProductDependencies,
  excludeId?: string,
): Promise<void> {
  const bySlug = await deps.products.findBySlug(props.slug);
  if (bySlug && bySlug.id !== excludeId) {
    throw new ConflictError('A product with this slug already exists.', 'PRODUCT_SLUG_TAKEN');
  }
  const byCode = await deps.products.findByProductCodeKey(props.productCodeKey);
  if (byCode && byCode.id !== excludeId) {
    throw new ConflictError('A product with this code already exists.', 'PRODUCT_CODE_TAKEN');
  }
}

export class ListProductsUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(query: ProductListQuery): Promise<ProductListDTO> {
    const result = await this.deps.products.list(query);
    const lookup = await buildLookup(result.items, this.deps);
    return {
      items: result.items.map((product) => toProductDTO(product, lookup)),
      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: result.total === 0 ? 0 : Math.ceil(result.total / query.limit),
      },
    };
  }
}

export class GetProductUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string): Promise<ProductDTO> {
    const product = await this.deps.products.findById(id);
    if (!product) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    return toDTOWithLookup(product, this.deps);
  }
}

export class CreateProductUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(input: ProductInput, actorId: string): Promise<ProductDTO> {
    const product = Product.create(input, actorId);
    const props = product.toProps();
    await validateReferences(props, this.deps);
    await assertUniqueFields(props, this.deps);
    const saved = await this.deps.products.save(product);
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.created',
      entityType: 'product',
      entityId: saved.id,
      summary: `Created product "${props.title}" (${props.productCode})`,
      metadata: {
        slug: props.slug,
        lifecycle: 'draft',
        productType: props.productType,
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class UpdateProductUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, input: ProductInput, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.update(existing.toProps(), input, actorId);
    const props = product.toProps();
    await validateReferences(props, this.deps);
    await assertUniqueFields(props, this.deps, existing.id);
    const saved = await this.deps.products.save(product);
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.updated',
      entityType: 'product',
      entityId: saved.id,
      summary: `Updated product "${props.title}" (${props.productCode})`,
      metadata: {
        slug: props.slug,
        lifecycle: props.lifecycle,
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class UpdateProductPackagesUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, packages: unknown, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.updatePackages(existing.toProps(), packages, actorId);
    const saved = await this.deps.products.save(product);
    const props = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.packages_updated',
      entityType: 'product',
      entityId: saved.id,
      summary: `Updated package tiers for "${props.title}" (${props.productCode})`,
      metadata: {
        packageTiers: props.packages.map((pkg) => pkg.tier).join(','),
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class PublishProductUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.publish(existing.toProps(), actorId);
    const saved = await this.deps.products.save(product);
    const props = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.published',
      entityType: 'product',
      entityId: saved.id,
      summary: `Published product "${props.title}" (${props.productCode})`,
      metadata: { slug: props.slug, lifecycle: 'published' },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}
