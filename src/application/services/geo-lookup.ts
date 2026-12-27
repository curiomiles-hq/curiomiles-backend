import type { GeoRepository } from '../../domain/repositories/geo.repository.js';
import { createFeatureLookup, type FeatureLookup } from '../mappers/geo.mapper.js';

export interface GeoLookupContext {
  features: FeatureLookup;
  countryNames: Map<string, string>;
}

export async function loadGeoLookup(geoRepository: GeoRepository): Promise<GeoLookupContext> {
  const [classes, codes, countries] = await Promise.all([
    geoRepository.listFeatureClasses(),
    geoRepository.listFeatureCodes(),
    geoRepository.listCountries({ page: 1, limit: 500 }),
  ]);
  return {
    features: createFeatureLookup(classes, codes),
    countryNames: new Map(countries.items.map((country) => [country.code, country.name])),
  };
}
