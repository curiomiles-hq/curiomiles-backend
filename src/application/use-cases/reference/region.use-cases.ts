import type { Region, RegionType } from '../../../domain/models/reference-data.js';
import type { CountryRepository } from '../../../domain/repositories/country.repository.js';
import type { RegionRepository } from '../../../domain/repositories/region.repository.js';
import { Slug } from '../../../domain/value-objects/slug.value-object.js';
import type { CountryDTO, PaginatedResponse, RegionDTO } from '../../dtos/reference.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toCountryDTO, toRegionDTO } from '../../mappers/reference.mapper.js';
import { normalizePagination, toPaginated } from '../../utils/pagination.js';

export interface ListRegionsInput {
  type?: RegionType;
  search?: string;
  page?: number;
  limit?: number;
}

export class ListRegionsUseCase {
  constructor(private readonly regions: RegionRepository) {}

  async execute(input: ListRegionsInput = {}): Promise<PaginatedResponse<RegionDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.regions.list({
      type: input.type,
      search: input.search,
      page,
      limit,
    });

    return toPaginated(items.map(toRegionDTO), total, page, limit);
  }
}

export class GetRegionUseCase {
  constructor(private readonly regions: RegionRepository) {}

  async execute(id: string): Promise<RegionDTO> {
    const region = await this.regions.findById(id);
    if (!region) {
      throw new NotFoundError(`Region with id "${id}" was not found.`, 'REGION_NOT_FOUND');
    }

    return toRegionDTO(region);
  }
}

export interface ListRegionCountriesInput {
  page?: number;
  limit?: number;
}

export class ListRegionCountriesUseCase {
  constructor(
    private readonly regions: RegionRepository,
    private readonly countries: CountryRepository,
  ) {}

  async execute(
    regionId: string,
    input: ListRegionCountriesInput = {},
  ): Promise<PaginatedResponse<CountryDTO>> {
    const region = await this.regions.findById(regionId);
    if (!region) {
      throw new NotFoundError(`Region with id "${regionId}" was not found.`, 'REGION_NOT_FOUND');
    }

    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.countries.list({
      region: region.type === 'continent' ? region.id : undefined,
      subregion: region.type === 'subregion' ? region.id : undefined,
      page,
      limit,
    });

    return toPaginated(items.map(toCountryDTO), total, page, limit);
  }
}

export interface CreateRegionInput {
  name: string;
  type: RegionType;
  parent?: string | null;
  lat?: number;
  lng?: number;
}

export class CreateRegionUseCase {
  constructor(private readonly regions: RegionRepository) {}

  async execute(input: CreateRegionInput): Promise<RegionDTO> {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 100) {
      throw new ValidationError(
        'Region name must be between 2 and 100 characters.',
        'INVALID_REGION_NAME',
      );
    }

    let parentId: string | null = null;

    if (input.type === 'continent') {
      if (input.parent !== undefined && input.parent !== null) {
        throw new ValidationError('Continents cannot have a parent region.', 'PARENT_NOT_ALLOWED');
      }
    } else {
      const candidate = (input.parent ?? '').trim();
      if (candidate.length === 0) {
        throw new ValidationError(
          'A subregion requires a parent continent id.',
          'REGION_PARENT_REQUIRED',
        );
      }

      const parentRegion = await this.regions.findById(candidate);
      if (!parentRegion) {
        throw new NotFoundError(
          `Parent region with id "${candidate}" was not found.`,
          'REGION_NOT_FOUND',
        );
      }

      if (parentRegion.type !== 'continent') {
        throw new ValidationError(
          `Parent region "${candidate}" is not a continent.`,
          'INVALID_REGION_PARENT',
        );
      }

      parentId = candidate;
    }

    if ((input.lat === undefined) !== (input.lng === undefined)) {
      throw new ValidationError('lat and lng must be provided together.', 'INVALID_COORDINATES');
    }

    if (
      (input.lat !== undefined &&
        (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90)) ||
      (input.lng !== undefined &&
        (!Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180))
    ) {
      throw new ValidationError(
        'Coordinates must be latitude -90..90 and longitude -180..180.',
        'INVALID_COORDINATES',
      );
    }

    const slug = Slug.create(name).value;
    const id = `${input.type === 'continent' ? 'REG-custom' : 'SUB-custom'}-${slug}`;

    if (await this.regions.exists(id)) {
      throw new ConflictError(
        `A custom region with id "${id}" already exists.`,
        'REGION_ALREADY_EXISTS',
      );
    }

    const region: Region = {
      id,
      name,
      type: input.type,
      parent: input.type === 'continent' ? null : parentId,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      countryCount: 0,
      source: 'custom',
    };

    await this.regions.create(region);

    return toRegionDTO(region);
  }
}
