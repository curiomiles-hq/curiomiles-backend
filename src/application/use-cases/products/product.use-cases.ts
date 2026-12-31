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
import type { StayRepository } from '../../../domain/repositories/stay.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { DestinationReferencePort } from '../../ports/destination-reference.port.js';
import type { MediaAssetRepository } from '../../../domain/repositories/media-asset.repository.js';
import type {
  ProductDTO,
  ProductListDTO,
  ProductPublishingChecklistDTO,
} from '../../dtos/product.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import {
  toProductDTO,
  toProductPublishingChecklistDTO,
  type ProductLookup,
} from '../../mappers/product.mapper.js';
import {
  Product,
  type ProductInput,
  type ProductProps,
} from '../../../domain/entities/product.entity.js';
import {
  PRODUCT_ITINERARY_TIERS,
  type ProductItinerary,
} from '../../../domain/entities/product-itinerary.entity.js';
import type { ProductMedia } from '../../../domain/entities/product-media.entity.js';
import { evaluateProductPublishingChecks } from '../../../domain/entities/product-publishing.entity.js';

export interface ProductDependencies {
  products: ProductRepository;
  audiences: ProductAudienceRepository;
  themes: ProductThemeRepository;
  destinationReferences: DestinationReferencePort;
  activities: ActivityRepository;
  stays: StayRepository;
  supplyOptions: SupplyOptionRepository;
  mediaAssets: MediaAssetRepository;
  auditLogs: AuditLogRepository;
}

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

function itineraryTierContents(itinerary: ProductItinerary) {
  return itinerary.days.flatMap((day) => PRODUCT_ITINERARY_TIERS.map((tier) => day.tiers[tier]));
}

function itineraryItems(itinerary: ProductItinerary) {
  return itineraryTierContents(itinerary).flatMap((content) => content.items);
}

async function buildLookup(products: Product[], deps: ProductDependencies): Promise<ProductLookup> {
  const propsList = products.map((product) => product.toProps());
  const itineraries = propsList
    .map((props) => props.itinerary)
    .filter((itinerary): itinerary is ProductItinerary => itinerary !== null);
  const itineraryEntries = itineraries.flatMap(itineraryItems);
  const transferDestinationIds = itineraryEntries.flatMap((item) =>
    item.type === 'transfer' ? [item.startDestinationId, item.endDestinationId] : [],
  );
  const overnightDestinationIds = itineraries.flatMap((itinerary) =>
    itinerary.days.flatMap((day) =>
      day.overnightDestinationId ? [day.overnightDestinationId] : [],
    ),
  );
  const destinationIds = uniqueIds([
    ...propsList.flatMap((props) => props.destinationIds),
    ...transferDestinationIds,
    ...overnightDestinationIds,
  ]);
  const activityIds = uniqueIds([
    ...propsList.map((props) => props.eventActivityId),
    ...itineraryEntries.flatMap((item) => (item.type === 'activity' ? [item.activityId] : [])),
  ]);
  const stayIds = uniqueIds(
    itineraryEntries.flatMap((item) => (item.type === 'stay' ? [item.stayId] : [])),
  );
  const audienceIds = uniqueIds(propsList.flatMap((props) => props.audienceIds));
  const themeIds = uniqueIds(propsList.flatMap((props) => props.themeIds));
  const mediaIds = uniqueIds(
    propsList.flatMap((props) =>
      props.media
        ? [
            ...props.media.desktop.items,
            ...props.media.mobile.items,
            ...(props.media.desktop.cover?.mediaIds ?? []),
            ...(props.media.mobile.cover?.mediaIds ?? []),
          ]
        : [],
    ),
  );

  const [destinationRefs, activityDocs, stayDocs, audiences, themes, mediaAssets] =
    await Promise.all([
      destinationIds.length > 0 ? deps.destinationReferences.findByIds(destinationIds) : [],
      Promise.all(activityIds.map((id) => deps.activities.findById(id))),
      Promise.all(stayIds.map((id) => deps.stays.findById(id))),
      audienceIds.length > 0 ? deps.audiences.findByIds(audienceIds) : [],
      themeIds.length > 0 ? deps.themes.findByIds(themeIds) : [],
      mediaIds.length > 0 ? deps.mediaAssets.findByIds(mediaIds) : [],
    ]);

  const presentActivities = activityDocs.filter(
    (activity): activity is NonNullable<typeof activity> => activity !== null,
  );
  const presentStays = stayDocs.filter((stay): stay is NonNullable<typeof stay> => stay !== null);
  const categoryIds = uniqueIds([
    ...propsList.flatMap((props) => props.activityRatings.map((rating) => rating.categoryId)),
    ...presentActivities.map((activity) => activity.toProps().categoryId),
    ...presentStays.flatMap((stay) => {
      const props = stay.toProps();
      return [props.typeId, props.hotelCategoryId];
    }),
  ]);
  const categories = categoryIds.length > 0 ? await deps.supplyOptions.findByIds(categoryIds) : [];
  const optionNames = new Map(categories.map((option) => [option.id, option.name]));
  const categoryNames = new Map(
    categories
      .filter((option) => option.category === 'activity_category')
      .map((option) => [option.id, option.name]),
  );

  const lookup: ProductLookup = {
    destinations: new Map(destinationRefs.map((ref) => [ref.id, ref.name])),
    stays: new Map(
      presentStays.map((stay) => {
        const props = stay.toProps();
        return [
          props.id,
          {
            name: props.name,
            destination: props.destination,
            location: props.location,
            starRating: props.starRating,
            typeName: optionNames.get(props.typeId) ?? '',
          },
        ];
      }),
    ),
    activities: new Map(
      presentActivities.map((activity) => {
        const props = activity.toProps();
        return [
          props.id,
          {
            name: props.name,
            destination: props.destination,
            durationMinutes: props.durationMinutes,
            categoryName: categoryNames.get(props.categoryId) ?? props.categoryId,
          },
        ];
      }),
    ),
    audiences: new Map(audiences.map((item) => [item.toProps().id, item.toProps().name])),
    themes: new Map(themes.map((item) => [item.toProps().id, item.toProps().name])),
    activityCategories: categoryNames,
    mediaAssets: new Map(
      mediaAssets.map((asset) => {
        const props = asset.toProps();
        return [
          props.id,
          {
            id: props.id,
            url: props.url,
            mediaType: props.mediaType,
            mimeType: props.mimeType,
            title: props.title,
            alt: props.alt,
            width: props.width,
            height: props.height,
            durationSeconds: props.durationSeconds,
          },
        ];
      }),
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

async function validateItineraryReferences(
  itinerary: ProductItinerary,
  deps: ProductDependencies,
  productDestinationIds: string[],
): Promise<void> {
  const allowedDestinations = new Set(productDestinationIds);
  const overnightIds = uniqueIds(
    itinerary.days.flatMap((day) =>
      day.overnightDestinationId ? [day.overnightDestinationId] : [],
    ),
  );
  if (overnightIds.some((id) => !allowedDestinations.has(id))) {
    throw new ValidationError(
      'Choose overnight destinations from the product destinations.',
      'PRODUCT_ITINERARY_OVERNIGHT_INVALID',
    );
  }
  const items = itineraryItems(itinerary);
  const stayIds = uniqueIds(items.flatMap((item) => (item.type === 'stay' ? [item.stayId] : [])));
  if (stayIds.length > 0) {
    const stays = await Promise.all(stayIds.map((id) => deps.stays.findById(id)));
    if (stays.some((stay) => stay === null)) {
      throw new ValidationError(
        'One or more selected stays are invalid.',
        'PRODUCT_ITINERARY_STAY_INVALID',
      );
    }
  }
  const activityIds = uniqueIds(
    items.flatMap((item) => (item.type === 'activity' ? [item.activityId] : [])),
  );
  if (activityIds.length > 0) {
    const activities = await Promise.all(activityIds.map((id) => deps.activities.findById(id)));
    if (activities.some((activity) => activity === null)) {
      throw new ValidationError(
        'One or more selected activities are invalid.',
        'PRODUCT_ITINERARY_ACTIVITY_INVALID',
      );
    }
  }
  const destinationIds = uniqueIds(
    items.flatMap((item) =>
      item.type === 'transfer' ? [item.startDestinationId, item.endDestinationId] : [],
    ),
  );
  if (destinationIds.length > 0) {
    const refs = await deps.destinationReferences.findByIds(destinationIds);
    const resolved = new Set(refs.map((ref) => ref.id));
    if (destinationIds.some((id) => !resolved.has(id))) {
      throw new ValidationError(
        'One or more transfer destinations are invalid.',
        'PRODUCT_ITINERARY_TRANSFER_INVALID',
      );
    }
  }
}

async function validateMediaReferences(
  media: ProductMedia,
  deps: ProductDependencies,
): Promise<void> {
  const imageIds = uniqueIds([
    ...media.desktop.items,
    ...media.mobile.items,
    ...(media.desktop.cover?.type !== 'video' ? (media.desktop.cover?.mediaIds ?? []) : []),
    ...(media.mobile.cover?.type !== 'video' ? (media.mobile.cover?.mediaIds ?? []) : []),
  ]);
  if (imageIds.length > 0) {
    const assets = await deps.mediaAssets.findByIds(imageIds);
    const imageSet = new Set(
      assets
        .filter((asset) => asset.toProps().mediaType === 'image')
        .map((asset) => asset.toProps().id),
    );
    if (imageIds.some((id) => !imageSet.has(id))) {
      throw new ValidationError(
        'One or more selected product images are invalid.',
        'PRODUCT_MEDIA_ITEM_INVALID',
      );
    }
  }
  const videoIds = uniqueIds([
    ...(media.desktop.cover?.type === 'video' ? media.desktop.cover.mediaIds : []),
    ...(media.mobile.cover?.type === 'video' ? media.mobile.cover.mediaIds : []),
  ]);
  if (videoIds.length > 0) {
    const assets = await deps.mediaAssets.findByIds(videoIds);
    const videoSet = new Set(
      assets
        .filter((asset) => asset.toProps().mediaType === 'video')
        .map((asset) => asset.toProps().id),
    );
    if (videoIds.some((id) => !videoSet.has(id))) {
      throw new ValidationError(
        'Choose a valid video cover from the media gallery.',
        'PRODUCT_MEDIA_VIDEO_COVER_INVALID',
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
    if (props.itinerary) {
      await validateItineraryReferences(props.itinerary, this.deps, props.destinationIds);
    }
    if (props.media) {
      await validateMediaReferences(props.media, this.deps);
    }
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
    if (input.itinerary !== undefined && props.itinerary) {
      await validateItineraryReferences(props.itinerary, this.deps, props.destinationIds);
    }
    if (input.media !== undefined && props.media) {
      await validateMediaReferences(props.media, this.deps);
    }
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

export class UpdateProductItineraryUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, itineraryInput: unknown, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.updateItinerary(existing.toProps(), itineraryInput, actorId);
    const props = product.toProps();
    if (props.itinerary) {
      await validateItineraryReferences(props.itinerary, this.deps, props.destinationIds);
    }
    const saved = await this.deps.products.save(product);
    const savedProps = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.itinerary_updated',
      entityType: 'product',
      entityId: saved.id,
      summary: `Updated itinerary for "${savedProps.title}" (${savedProps.productCode})`,
      metadata: {
        startEndType: savedProps.itinerary?.startEndType ?? '',
        dayCount: savedProps.itinerary?.days.length ?? 0,
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class UpdateProductInclusionExclusionFaqUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, input: unknown, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.updateInclusionExclusionFaq(existing.toProps(), input, actorId);
    const saved = await this.deps.products.save(product);
    const props = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.inclusion_exclusion_faq_updated',
      entityType: 'product',
      entityId: saved.id,
      summary: `Updated inclusions, exclusions, and FAQ for "${props.title}" (${props.productCode})`,
      metadata: {
        inclusionsSameForAll: props.inclusionExclusionFaq?.inclusions.sameForAll ?? false,
        exclusionsSameForAll: props.inclusionExclusionFaq?.exclusions.sameForAll ?? false,
        faqsSameForAll: props.inclusionExclusionFaq?.faqs.sameForAll ?? false,
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class UpdateProductMediaUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, input: unknown, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.updateMedia(existing.toProps(), input, actorId);
    const props = product.toProps();
    if (props.media) {
      await validateMediaReferences(props.media, this.deps);
    }
    const saved = await this.deps.products.save(product);
    const savedProps = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.media_updated',
      entityType: 'product',
      entityId: saved.id,
      summary: `Updated media for "${savedProps.title}" (${savedProps.productCode})`,
      metadata: {
        desktopImageCount: savedProps.media?.desktop.items.length ?? 0,
        mobileImageCount: savedProps.media?.mobile.items.length ?? 0,
        desktopCoverType: savedProps.media?.desktop.cover?.type ?? 'none',
        mobileCoverType: savedProps.media?.mobile.cover?.type ?? 'none',
      },
    });
    return toDTOWithLookup(saved, this.deps);
  }
}

export class GetProductPublishingChecksUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string): Promise<ProductPublishingChecklistDTO> {
    const product = await this.deps.products.findById(id);
    if (!product) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    return toProductPublishingChecklistDTO(evaluateProductPublishingChecks(product.toProps()));
  }
}

export class SaveProductDraftUseCase {
  constructor(private readonly deps: ProductDependencies) {}

  async execute(id: string, actorId: string): Promise<ProductDTO> {
    const existing = await this.deps.products.findById(id);
    if (!existing) {
      throw new NotFoundError('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    const product = Product.saveDraft(existing.toProps(), actorId);
    const saved = await this.deps.products.save(product);
    const props = saved.toProps();
    await this.deps.auditLogs.create({
      actorId,
      action: 'product.draft_saved',
      entityType: 'product',
      entityId: saved.id,
      summary: `Saved draft for "${props.title}" (${props.productCode})`,
      metadata: { slug: props.slug, lifecycle: props.lifecycle },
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
