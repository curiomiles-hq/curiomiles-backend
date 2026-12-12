import type { City } from '../../../domain/models/reference-data.js';
import type { CityRepository } from '../../../domain/repositories/city.repository.js';
import type { CountryRepository } from '../../../domain/repositories/country.repository.js';
import type { CurrencyRepository } from '../../../domain/repositories/currency.repository.js';
import type { RegionRepository } from '../../../domain/repositories/region.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type {
  CityDTO,
  CityDetailDTO,
  NearbyCitiesResponse,
  PaginatedResponse,
} from '../../dtos/reference.dto.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toCityDTO, toCityDetailDTO, toNearbyCityDTO } from '../../mappers/reference.mapper.js';
import { normalizePagination, toPaginated } from '../../utils/pagination.js';

export interface ListCitiesInput {
  country?: string;
  region?: string;
  subregion?: string;
  admin1?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export class ListCitiesUseCase {
  constructor(private readonly cities: CityRepository) {}

  async execute(input: ListCitiesInput = {}): Promise<PaginatedResponse<CityDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.cities.list({
      country: input.country,
      region: input.region,
      subregion: input.subregion,
      admin1: input.admin1,
      search: input.search,
      page,
      limit,
    });

    return toPaginated(items.map(toCityDTO), total, page, limit);
  }
}

export class GetCityUseCase {
  constructor(
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly regions: RegionRepository,
    private readonly currencies: CurrencyRepository,
  ) {}

  async execute(id: string): Promise<CityDetailDTO> {
    const city = await this.cities.findById(id);
    if (!city) {
      throw new NotFoundError(`City with id "${id}" was not found.`, 'CITY_NOT_FOUND');
    }

    const [country, region] = await Promise.all([
      this.countries.findById(city.country),
      this.regions.findById(city.region),
    ]);

    if (!country) {
      throw new NotFoundError(
        `Country with id "${city.country}" was not found.`,
        'COUNTRY_NOT_FOUND',
      );
    }

    if (!region) {
      throw new NotFoundError(`Region with id "${city.region}" was not found.`, 'REGION_NOT_FOUND');
    }

    const currencies = await this.currencies.findByIds(country.currencies);

    return toCityDetailDTO(city, country, region, currencies);
  }
}

export interface FindNearbyCitiesInput {
  lat: number;
  lng: number;
  radiusKm: number;
  limit?: number;
}

export class FindNearbyCitiesUseCase {
  constructor(private readonly cities: CityRepository) {}

  async execute(input: FindNearbyCitiesInput): Promise<NearbyCitiesResponse> {
    if (
      !Number.isFinite(input.lat) ||
      input.lat < -90 ||
      input.lat > 90 ||
      !Number.isFinite(input.lng) ||
      input.lng < -180 ||
      input.lng > 180
    ) {
      throw new ValidationError(
        'Coordinates must be latitude -90..90 and longitude -180..180.',
        'INVALID_COORDINATES',
      );
    }

    if (!Number.isFinite(input.radiusKm) || input.radiusKm <= 0 || input.radiusKm > 1_000) {
      throw new ValidationError(
        'radiusKm must be greater than 0 and at most 1000.',
        'INVALID_RADIUS',
      );
    }

    const limit = Math.min(Math.max(1, Math.trunc(input.limit ?? 20)), 100);
    const cities = await this.cities.findNearby({
      lat: input.lat,
      lng: input.lng,
      radiusKm: input.radiusKm,
      limit,
    });

    return {
      data: cities.map(toNearbyCityDTO),
      meta: {
        lat: input.lat,
        lng: input.lng,
        radiusKm: input.radiusKm,
        limit,
        count: cities.length,
      },
    };
  }
}

export interface CreateCityInput {
  name: string;
  country: string;
  lat: number;
  lng: number;
  admin1?: string | null;
  admin2?: string | null;
}

export class CreateCityUseCase {
  constructor(
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateCityInput): Promise<CityDTO> {
    const name = normalizeCityName(input.name);
    assertCoordinates(input.lat, input.lng);

    const country = await this.countries.findById(input.country);
    if (!country) {
      throw new NotFoundError(
        `Country with id "${input.country}" was not found.`,
        'COUNTRY_NOT_FOUND',
      );
    }

    const city: City = {
      id: `city_custom_${this.idGenerator.generate()}`,
      name,
      lat: input.lat,
      lng: input.lng,
      country: country.id,
      region: country.region,
      subregion: country.subregion,
      admin1: normalizeAdminName(input.admin1),
      admin2: normalizeAdminName(input.admin2),
      source: 'custom',
    };

    await this.cities.create(city);

    return toCityDTO(city);
  }
}

export interface UpdateCityInput {
  name?: string;
  country?: string;
  lat?: number;
  lng?: number;
  admin1?: string | null;
  admin2?: string | null;
}

export class UpdateCityUseCase {
  constructor(
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
  ) {}

  async execute(id: string, input: UpdateCityInput): Promise<CityDTO> {
    const city = await this.cities.findById(id);
    if (!city) {
      throw new NotFoundError(`City with id "${id}" was not found.`, 'CITY_NOT_FOUND');
    }

    if (city.source !== 'custom') {
      throw new ForbiddenError(
        'Reference cities are read-only. Create a custom city instead.',
        'REFERENCE_CITY_READ_ONLY',
      );
    }

    const name = input.name === undefined ? city.name : normalizeCityName(input.name);

    if ((input.lat === undefined) !== (input.lng === undefined)) {
      throw new ValidationError(
        'Latitude and longitude must be provided together.',
        'INVALID_COORDINATES',
      );
    }

    const lat = input.lat ?? city.lat;
    const lng = input.lng ?? city.lng;
    assertCoordinates(lat, lng);

    const country =
      input.country === undefined
        ? await this.countries.findById(city.country)
        : await this.countries.findById(input.country);

    if (!country) {
      throw new NotFoundError(
        `Country with id "${input.country ?? city.country}" was not found.`,
        'COUNTRY_NOT_FOUND',
      );
    }

    const updated: City = {
      ...city,
      name,
      lat,
      lng,
      country: country.id,
      region: country.region,
      subregion: country.subregion,
      admin1: input.admin1 === undefined ? city.admin1 : normalizeAdminName(input.admin1),
      admin2: input.admin2 === undefined ? city.admin2 : normalizeAdminName(input.admin2),
    };

    await this.cities.update(id, updated);

    return toCityDTO(updated);
  }
}

export class DeleteCityUseCase {
  constructor(private readonly cities: CityRepository) {}

  async execute(id: string): Promise<void> {
    const city = await this.cities.findById(id);
    if (!city) {
      throw new NotFoundError(`City with id "${id}" was not found.`, 'CITY_NOT_FOUND');
    }

    if (city.source !== 'custom') {
      throw new ForbiddenError(
        'Reference cities are read-only and cannot be deleted.',
        'REFERENCE_CITY_READ_ONLY',
      );
    }

    await this.cities.delete(id);
  }
}

function normalizeCityName(value: string): string {
  const name = value.trim();
  if (name.length < 2 || name.length > 120) {
    throw new ValidationError(
      'City name must be between 2 and 120 characters.',
      'INVALID_CITY_NAME',
    );
  }
  return name;
}

function assertCoordinates(lat: number, lng: number): void {
  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    throw new ValidationError(
      'Coordinates must be latitude -90..90 and longitude -180..180.',
      'INVALID_COORDINATES',
    );
  }
}

function normalizeAdminName(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}
