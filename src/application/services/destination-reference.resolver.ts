import type { City, Country, Region } from '../../domain/models/reference-data.js';
import type { CityRepository } from '../../domain/repositories/city.repository.js';
import type { CountryRepository } from '../../domain/repositories/country.repository.js';
import type { RegionRepository } from '../../domain/repositories/region.repository.js';
import { NotFoundError, ValidationError } from '../errors/application.error.js';

export interface DestinationReferenceInput {
  countryId: string;
  cityId?: string | null;
  regionId?: string;
  subregionId?: string | null;
  lat?: number;
  lng?: number;
}

export interface ResolvedDestinationReferences {
  country: Country;
  city: City | null;
  region: Region;
  subregion: Region | null;
  lat: number;
  lng: number;
}

/**
 * Cross-aggregate validation for destinations: a destination must point at a
 * real country, a city that belongs to that country, and a consistent
 * continent/subregion pair. Coordinates fall back city → country.
 */
export class DestinationReferenceResolver {
  constructor(
    private readonly countries: CountryRepository,
    private readonly cities: CityRepository,
    private readonly regions: RegionRepository,
  ) {}

  async resolve(input: DestinationReferenceInput): Promise<ResolvedDestinationReferences> {
    const country = await this.countries.findById(input.countryId);
    if (!country) {
      throw new NotFoundError(
        `Country with id "${input.countryId}" was not found.`,
        'COUNTRY_NOT_FOUND',
      );
    }

    let city: City | null = null;
    if (input.cityId !== undefined && input.cityId !== null) {
      city = await this.cities.findById(input.cityId);
      if (!city) {
        throw new NotFoundError(`City with id "${input.cityId}" was not found.`, 'CITY_NOT_FOUND');
      }

      if (city.country !== country.id) {
        throw new ValidationError(
          `City "${city.id}" does not belong to country "${country.id}".`,
          'CITY_COUNTRY_MISMATCH',
        );
      }
    }

    const regionId = input.regionId ?? country.region;
    const region = await this.regions.findById(regionId);
    if (!region) {
      throw new NotFoundError(`Region with id "${regionId}" was not found.`, 'REGION_NOT_FOUND');
    }

    if (region.type !== 'continent') {
      throw new ValidationError(`Region "${region.id}" is not a continent.`, 'INVALID_REGION_TYPE');
    }

    const subregionId = input.subregionId !== undefined ? input.subregionId : country.subregion;

    let subregion: Region | null = null;
    if (subregionId !== null) {
      subregion = await this.regions.findById(subregionId);
      if (!subregion) {
        throw new NotFoundError(
          `Subregion with id "${subregionId}" was not found.`,
          'REGION_NOT_FOUND',
        );
      }

      if (subregion.type !== 'subregion') {
        throw new ValidationError(
          `Region "${subregion.id}" is not a subregion.`,
          'INVALID_REGION_TYPE',
        );
      }

      if (subregion.parent !== region.id) {
        throw new ValidationError(
          `Subregion "${subregion.id}" does not belong to region "${region.id}".`,
          'REGION_PARENT_MISMATCH',
        );
      }
    }

    if ((input.lat === undefined) !== (input.lng === undefined)) {
      throw new ValidationError('lat and lng must be provided together.', 'INVALID_COORDINATES');
    }

    return {
      country,
      city,
      region,
      subregion,
      lat: input.lat ?? city?.lat ?? country.lat,
      lng: input.lng ?? city?.lng ?? country.lng,
    };
  }
}
