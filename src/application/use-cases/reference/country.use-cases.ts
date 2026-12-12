import type { CityRepository } from '../../../domain/repositories/city.repository.js';
import type { CountryRepository } from '../../../domain/repositories/country.repository.js';
import type { CityDTO, CountryDTO, PaginatedResponse } from '../../dtos/reference.dto.js';
import { NotFoundError } from '../../errors/application.error.js';
import { toCityDTO, toCountryDTO } from '../../mappers/reference.mapper.js';
import { normalizePagination, toPaginated } from '../../utils/pagination.js';

export interface ListCountriesInput {
  region?: string;
  subregion?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export class ListCountriesUseCase {
  constructor(private readonly countries: CountryRepository) {}

  async execute(input: ListCountriesInput = {}): Promise<PaginatedResponse<CountryDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.countries.list({
      region: input.region,
      subregion: input.subregion,
      search: input.search,
      page,
      limit,
    });

    return toPaginated(items.map(toCountryDTO), total, page, limit);
  }
}

export class GetCountryUseCase {
  constructor(private readonly countries: CountryRepository) {}

  async execute(id: string): Promise<CountryDTO> {
    const country = await this.countries.findById(id);
    if (!country) {
      throw new NotFoundError(`Country with id "${id}" was not found.`, 'COUNTRY_NOT_FOUND');
    }

    return toCountryDTO(country);
  }
}

export interface ListCountryCitiesInput {
  page?: number;
  limit?: number;
}

export class ListCountryCitiesUseCase {
  constructor(
    private readonly countries: CountryRepository,
    private readonly cities: CityRepository,
  ) {}

  async execute(
    countryId: string,
    input: ListCountryCitiesInput = {},
  ): Promise<PaginatedResponse<CityDTO>> {
    const country = await this.countries.findById(countryId);
    if (!country) {
      throw new NotFoundError(`Country with id "${countryId}" was not found.`, 'COUNTRY_NOT_FOUND');
    }

    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.cities.list({
      country: country.id,
      page,
      limit,
    });

    return toPaginated(items.map(toCityDTO), total, page, limit);
  }
}
