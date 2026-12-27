import type { Destination } from '../../domain/entities/destination.entity.js';
import type { DestinationCategoryRepository } from '../../domain/repositories/destination-category.repository.js';
import type { GeoRepository } from '../../domain/repositories/geo.repository.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import type { DestinationLookup } from '../mappers/destination.mapper.js';
import { createFeatureLookup } from '../mappers/geo.mapper.js';

export interface DestinationLookupDependencies {
  categories: DestinationCategoryRepository;
  geo: GeoRepository;
  users: UserRepository;
}

export async function buildDestinationLookup(
  destinations: Destination[],
  dependencies: DestinationLookupDependencies,
): Promise<DestinationLookup> {
  const [categories, countries, featureClasses, featureCodes] = await Promise.all([
    dependencies.categories.list(true),
    dependencies.geo.listCountries({ page: 1, limit: 500 }),
    dependencies.geo.listFeatureClasses(),
    dependencies.geo.listFeatureCodes(),
  ]);
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  const countryMap = new Map(countries.items.map((country) => [country.code, country]));
  const creatorIds = Array.from(
    new Set(destinations.map((destination) => destination.toProps().createdBy)),
  );
  const creatorResults = await Promise.all(
    creatorIds.map(async (id) => [id, await dependencies.users.findById(id)] as const),
  );
  const creators = new Map<string, { id: string; name: string; email: string }>();
  for (const [id, user] of creatorResults) {
    if (!user) continue;
    const props = user.toProps();
    creators.set(id, {
      id: user.id,
      name: `${props.firstName} ${props.lastName}`.trim(),
      email: props.email,
    });
  }
  const placeIds = Array.from(
    new Set(
      destinations
        .map((destination) => destination.toProps().geoPlaceId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const places = placeIds.length > 0 ? await dependencies.geo.findPlacesByIds(placeIds) : [];
  return {
    categories: categoryMap,
    countries: countryMap,
    creators,
    places: new Map(places.map((place) => [place.id, place])),
    features: createFeatureLookup(featureClasses, featureCodes),
  };
}
