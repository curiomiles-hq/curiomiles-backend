import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import type {
  DestinationDTO,
  DestinationListMetaDTO,
  DestinationOverviewDTO,
} from '../../dtos/destination.dto.js';
import {
  Destination,
  type DestinationInput,
  type DestinationUpdateInput,
} from '../../../domain/entities/destination.entity.js';
import { GeoPlace } from '../../../domain/entities/geo-place.entity.js';
import type { DestinationCategoryRepository } from '../../../domain/repositories/destination-category.repository.js';
import type {
  DestinationListQuery,
  DestinationRepository,
} from '../../../domain/repositories/destination.repository.js';
import type { GeoRepository } from '../../../domain/repositories/geo.repository.js';
import type { ImportJobRepository } from '../../../domain/repositories/import-job.repository.js';
import type { AuditLogRepository } from '../../../domain/repositories/audit-log.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import { normalizeGeoText } from '../../../domain/services/geo-text.js';
import { buildDestinationLookup } from '../../services/destination-lookup.js';
import {
  toDestinationDTO,
  toImportJobDTO,
  toAuditLogSummary,
} from '../../mappers/destination.mapper.js';

function totalPages(total: number, limit: number): number {
  return total === 0 ? 0 : Math.ceil(total / limit);
}

function geoDistanceDegrees(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.sqrt((lat1 - lat2) ** 2 + (lng1 - lng2) ** 2);
}

export class ListDestinationsUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly categories: DestinationCategoryRepository,
    private readonly geo: GeoRepository,
    private readonly users: UserRepository,
  ) {}

  async execute(
    query: DestinationListQuery,
  ): Promise<{ data: DestinationDTO[]; meta: DestinationListMetaDTO }> {
    const result = await this.destinations.list(query);
    const lookup = await buildDestinationLookup(result.items, {
      categories: this.categories,
      geo: this.geo,
      users: this.users,
    });
    return {
      data: result.items.map((destination) => toDestinationDTO(destination, lookup)),
      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: totalPages(result.total, query.limit),
      },
    };
  }
}

export class SearchDestinationsUseCase {
  constructor(private readonly listUseCase: ListDestinationsUseCase) {}

  execute(query: DestinationListQuery) {
    return this.listUseCase.execute(query);
  }
}

export class GetDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly categories: DestinationCategoryRepository,
    private readonly geo: GeoRepository,
    private readonly users: UserRepository,
  ) {}

  async execute(id: string): Promise<DestinationDTO> {
    const destination = await this.destinations.findById(id);
    if (!destination) {
      throw new NotFoundError('Destination not found.', 'DESTINATION_NOT_FOUND');
    }
    const lookup = await buildDestinationLookup([destination], {
      categories: this.categories,
      geo: this.geo,
      users: this.users,
    });
    return toDestinationDTO(destination, lookup);
  }
}

async function resolveCategoryFields(
  categories: DestinationCategoryRepository,
  input: DestinationInput | DestinationUpdateInput,
): Promise<{ categoryId: string; subcategoryId: string }> {
  const category = await categories.findById(input.categoryId);
  if (!category || !category.toProps().isActive) {
    throw new ValidationError(
      'Choose an active destination category.',
      'DESTINATION_CATEGORY_INVALID',
    );
  }
  if (input.subcategoryId) {
    const subcategory = await categories.findById(input.subcategoryId);
    if (
      !subcategory ||
      !subcategory.toProps().isActive ||
      subcategory.toProps().parentId !== category.id
    ) {
      throw new ValidationError(
        'Choose an active subcategory belonging to the selected category.',
        'DESTINATION_SUBCATEGORY_INVALID',
      );
    }
    return { categoryId: category.id, subcategoryId: subcategory.id };
  }
  return { categoryId: category.id, subcategoryId: '' };
}

export class CreateDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly categories: DestinationCategoryRepository,
    private readonly geo: GeoRepository,
    private readonly users: UserRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(input: DestinationInput, actorId: string): Promise<DestinationDTO> {
    const categoryFields = await resolveCategoryFields(this.categories, input);
    const countryCode = input.countryCode.trim().toUpperCase();
    const country = await this.geo.findCountryByCode(countryCode);
    if (!country) {
      throw new ValidationError('Choose a valid country.', 'DESTINATION_COUNTRY_INVALID');
    }
    const nameKey = normalizeGeoText(input.name) || input.name.trim().toLowerCase();
    const existingDestinations = await this.destinations.findDuplicates(nameKey, countryCode);
    if (existingDestinations.length > 0) {
      throw new ConflictError(
        'A destination with this name already exists in the selected country.',
        'DESTINATION_DUPLICATE',
      );
    }

    let geoPlace: GeoPlace;
    let sourceType = input.sourceType;
    if (input.geoPlaceId) {
      const existingPlace = await this.geo.findPlaceById(input.geoPlaceId);
      if (!existingPlace) {
        throw new ValidationError(
          'Choose a valid geographical place.',
          'DESTINATION_GEO_PLACE_INVALID',
        );
      }
      if (existingPlace.toProps().countryCode !== countryCode) {
        throw new ValidationError(
          'The selected geographical place belongs to a different country.',
          'DESTINATION_GEO_PLACE_COUNTRY_MISMATCH',
        );
      }
      geoPlace = existingPlace;
      sourceType = input.sourceType ?? 'geonames';
      if (sourceType === 'external' && !input.externalReference?.trim()) {
        throw new ValidationError(
          'External reference is required for external destinations.',
          'DESTINATION_EXTERNAL_REFERENCE_REQUIRED',
        );
      }
    } else {
      if (input.sourceType === 'external' && !input.externalReference?.trim()) {
        throw new ValidationError(
          'External reference is required for external destinations.',
          'DESTINATION_EXTERNAL_REFERENCE_REQUIRED',
        );
      }
      const similar = await this.geo.findPlacesByNormalizedName(nameKey, countryCode, 20);
      const nearbyDuplicate = similar.find(
        (place) =>
          geoDistanceDegrees(
            place.toProps().latitude,
            place.toProps().longitude,
            input.latitude,
            input.longitude,
          ) <= 0.05,
      );
      if (nearbyDuplicate) {
        throw new ConflictError(
          'A similar geographical place already exists nearby. Select it instead of creating a duplicate.',
          'GEO_PLACE_DUPLICATE',
        );
      }
      geoPlace = await this.geo.savePlace(
        GeoPlace.createInternal({
          name: input.name,
          countryCode,
          admin1Code: input.admin1Code,
          admin1Name: input.admin1Name,
          admin2Code: input.admin2Code,
          admin2Name: input.admin2Name,
          latitude: input.latitude,
          longitude: input.longitude,
          createdBy: actorId,
        }),
      );
      sourceType = input.sourceType === 'external' ? 'external' : 'internal';
    }

    const destination = Destination.create(
      {
        ...input,
        ...categoryFields,
        countryCode,
        geoPlaceId: geoPlace.id,
        sourceType,
      },
      actorId,
    );
    const saved = await this.destinations.save(destination);

    if (!input.geoPlaceId) {
      const ancestors = await this.geo.findAncestorPlaces(geoPlace);
      await Promise.all(
        ancestors.map((ancestor) =>
          this.geo.createRelation({
            fromPlaceId: geoPlace.id,
            toPlaceId: ancestor.id,
            relationType: 'admin_parent',
            source: 'internal',
          }),
        ),
      );
    }

    await this.auditLogs.create({
      actorId,
      action: 'destination.created',
      entityType: 'destination',
      entityId: saved.id,
      summary: `Created destination "${saved.toProps().name}"`,
      metadata: { countryCode, categoryId: categoryFields.categoryId },
    });

    const lookup = await buildDestinationLookup([saved], {
      categories: this.categories,
      geo: this.geo,
      users: this.users,
    });
    return toDestinationDTO(saved, lookup);
  }
}

export class UpdateDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly categories: DestinationCategoryRepository,
    private readonly geo: GeoRepository,
    private readonly users: UserRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(
    id: string,
    input: DestinationUpdateInput,
    actorId: string,
  ): Promise<DestinationDTO> {
    const existing = await this.destinations.findById(id);
    if (!existing) {
      throw new NotFoundError('Destination not found.', 'DESTINATION_NOT_FOUND');
    }
    const categoryFields = await resolveCategoryFields(this.categories, input);
    const countryCode = input.countryCode.trim().toUpperCase();
    const country = await this.geo.findCountryByCode(countryCode);
    if (!country) {
      throw new ValidationError('Choose a valid country.', 'DESTINATION_COUNTRY_INVALID');
    }
    const nameKey = normalizeGeoText(input.name) || input.name.trim().toLowerCase();
    const duplicates = await this.destinations.findDuplicates(nameKey, countryCode, existing.id);
    if (duplicates.length > 0) {
      throw new ConflictError(
        'A destination with this name already exists in the selected country.',
        'DESTINATION_DUPLICATE',
      );
    }

    const existingProps = existing.toProps();
    let geoPlaceId = existingProps.geoPlaceId;
    let sourceType = input.sourceType ?? existingProps.sourceType;
    if (input.geoPlaceId && input.geoPlaceId !== existingProps.geoPlaceId) {
      const place = await this.geo.findPlaceById(input.geoPlaceId);
      if (!place) {
        throw new ValidationError(
          'Choose a valid geographical place.',
          'DESTINATION_GEO_PLACE_INVALID',
        );
      }
      if (place.toProps().countryCode !== countryCode) {
        throw new ValidationError(
          'The selected geographical place belongs to a different country.',
          'DESTINATION_GEO_PLACE_COUNTRY_MISMATCH',
        );
      }
      geoPlaceId = place.id;
      sourceType = input.sourceType ?? 'geonames';
    } else if (!geoPlaceId) {
      const similar = await this.geo.findPlacesByNormalizedName(nameKey, countryCode, 20);
      const nearbyDuplicate = similar.find(
        (place) =>
          geoDistanceDegrees(
            place.toProps().latitude,
            place.toProps().longitude,
            input.latitude,
            input.longitude,
          ) <= 0.05,
      );
      if (nearbyDuplicate) {
        throw new ConflictError(
          'A similar geographical place already exists nearby. Select it instead of creating a duplicate.',
          'GEO_PLACE_DUPLICATE',
        );
      }
      const createdPlace = await this.geo.savePlace(
        GeoPlace.createInternal({
          name: input.name,
          countryCode,
          admin1Code: input.admin1Code,
          admin1Name: input.admin1Name,
          admin2Code: input.admin2Code,
          admin2Name: input.admin2Name,
          latitude: input.latitude,
          longitude: input.longitude,
          createdBy: actorId,
        }),
      );
      geoPlaceId = createdPlace.id;
      sourceType = input.sourceType === 'external' ? 'external' : 'internal';
    } else {
      const linkedPlace = await this.geo.findPlaceById(geoPlaceId);
      if (linkedPlace && linkedPlace.toProps().dataSource === 'internal') {
        const updatedPlace = GeoPlace.updateInternal(linkedPlace.toProps(), {
          name: input.name,
          countryCode,
          admin1Code: input.admin1Code,
          admin1Name: input.admin1Name,
          admin2Code: input.admin2Code,
          admin2Name: input.admin2Name,
          latitude: input.latitude,
          longitude: input.longitude,
          createdBy: linkedPlace.toProps().createdBy,
        });
        await this.geo.savePlace(updatedPlace);
      }
    }

    if (sourceType === 'external' && !input.externalReference?.trim()) {
      throw new ValidationError(
        'External reference is required for external destinations.',
        'DESTINATION_EXTERNAL_REFERENCE_REQUIRED',
      );
    }
    const updated = Destination.update(existingProps, {
      ...input,
      ...categoryFields,
      countryCode,
      geoPlaceId,
      sourceType,
    });
    const saved = await this.destinations.save(updated);
    await this.auditLogs.create({
      actorId,
      action: 'destination.updated',
      entityType: 'destination',
      entityId: saved.id,
      summary: `Updated destination "${saved.toProps().name}"`,
      metadata: { countryCode, categoryId: categoryFields.categoryId },
    });
    const lookup = await buildDestinationLookup([saved], {
      categories: this.categories,
      geo: this.geo,
      users: this.users,
    });
    return toDestinationDTO(saved, lookup);
  }
}

export class TransitionDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly categories: DestinationCategoryRepository,
    private readonly geo: GeoRepository,
    private readonly users: UserRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  private async finish(
    id: string,
    actorId: string,
    action: string,
    summary: string,
  ): Promise<DestinationDTO> {
    const destination = await this.destinations.findById(id);
    if (!destination) {
      throw new NotFoundError('Destination not found.', 'DESTINATION_NOT_FOUND');
    }
    const next =
      action === 'submitted'
        ? destination.submitForReview()
        : action === 'verified'
          ? destination.verify(actorId)
          : action === 'published'
            ? destination.publish(actorId)
            : destination.archive(actorId);
    const saved = await this.destinations.save(next);
    await this.auditLogs.create({
      actorId,
      action: `destination.${action}`,
      entityType: 'destination',
      entityId: saved.id,
      summary,
      metadata: { status: saved.status },
    });
    const lookup = await buildDestinationLookup([saved], {
      categories: this.categories,
      geo: this.geo,
      users: this.users,
    });
    return toDestinationDTO(saved, lookup);
  }

  submitForReview(id: string, actorId: string): Promise<DestinationDTO> {
    return this.finish(id, actorId, 'submitted', 'Submitted destination for review');
  }

  verify(id: string, actorId: string): Promise<DestinationDTO> {
    return this.finish(id, actorId, 'verified', 'Verified destination');
  }

  publish(id: string, actorId: string): Promise<DestinationDTO> {
    return this.finish(id, actorId, 'published', 'Published destination');
  }

  archive(id: string, actorId: string): Promise<DestinationDTO> {
    return this.finish(id, actorId, 'archived', 'Archived destination');
  }
}

export class GetDestinationOverviewUseCase {
  constructor(
    private readonly geo: GeoRepository,
    private readonly destinations: DestinationRepository,
    private readonly importJobs: ImportJobRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(): Promise<DestinationOverviewDTO> {
    const [
      stats,
      totalDestinations,
      pendingReviews,
      failedImportJobs,
      recentActivity,
      recentImports,
      featureClasses,
    ] = await Promise.all([
      this.geo.getStats(),
      this.destinations.countAll(),
      this.destinations.countByStatus('pending_review'),
      this.importJobs.countFailed(),
      this.auditLogs.listRecent(10),
      this.importJobs.listRecent(5),
      this.geo.listFeatureClasses(),
    ]);
    return {
      stats: {
        totalPlaces: stats.totalPlaces,
        totalCountries: stats.totalCountries,
        totalStates: stats.totalStates,
        totalCitiesAndVillages: stats.totalCitiesAndVillages,
        totalNaturalFeatures: stats.totalNaturalFeatures,
        totalCuratedDestinations: totalDestinations,
        pendingDestinationReviews: pendingReviews,
        totalImportedRecords: stats.totalImportedPlaces,
        failedImportJobs,
        totalAlternateNames: stats.totalAlternateNames,
        totalInternalPlaces: stats.totalInternalPlaces,
      },
      recentActivity: recentActivity.map(toAuditLogSummary),
      recentImports: recentImports.map((job) => {
        const jobDto = toImportJobDTO(job);
        return {
          id: jobDto.id,
          source: jobDto.source,
          countryCode: jobDto.countryCode,
          status: jobDto.status,
          dryRun: jobDto.dryRun,
          totalRecords: jobDto.totalRecords,
          processedRecords: jobDto.processedRecords,
          insertedRecords: jobDto.insertedRecords,
          updatedRecords: jobDto.updatedRecords,
          skippedRecords: jobDto.skippedRecords,
          failedRecords: jobDto.failedRecords,
          startTime: jobDto.startTime,
          completionTime: jobDto.completionTime,
          createdAt: jobDto.createdAt,
        };
      }),
      catalog: {
        featureClasses: featureClasses.map((item) => ({ code: item.code, name: item.name })),
      },
    };
  }
}
