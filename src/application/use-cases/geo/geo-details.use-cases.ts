import { NotFoundError, ValidationError } from '../../errors/application.error.js';
import type {
  GeoAncestorDTO,
  GeoPlaceDetailDTO,
  GeoPlaceListMetaDTO,
  GeoPlaceNameDTO,
  GeoPlaceRelationDTO,
  GeoPlaceSummaryDTO,
} from '../../dtos/geo.dto.js';
import type { GeoPlace } from '../../../domain/entities/geo-place.entity.js';
import type { Country } from '../../../domain/entities/country.entity.js';
import type {
  GeoFeatureClassRecord,
  GeoFeatureCodeRecord,
  GeoRepository,
} from '../../../domain/repositories/geo.repository.js';
import { loadGeoLookup, type GeoLookupContext } from '../../services/geo-lookup.js';
import {
  toCountryDTO,
  toGeoAncestorDTO,
  toGeoFeatureClassDTO,
  toGeoFeatureCodeDTO,
  toGeoPlaceDetailDTO,
  toGeoPlaceNameDTO,
  toGeoPlaceRelationDTO,
  toGeoPlaceSummaryDTO,
} from '../../mappers/geo.mapper.js';
import type { CountryDTO, GeoFeatureClassDTO, GeoFeatureCodeDTO } from '../../dtos/geo.dto.js';

function pageMeta(total: number, page: number, limit: number): GeoPlaceListMetaDTO {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

async function buildRelationDTOs(
  geo: GeoRepository,
  place: GeoPlace,
  ancestors: GeoPlace[],
  lookup: GeoLookupContext,
  country: Country | null,
): Promise<GeoPlaceRelationDTO[]> {
  const records = await geo.listPlaceRelations(place.id, 50);
  const relatedIds = new Set<string>();
  for (const record of records) {
    if (record.fromPlaceId !== place.id) relatedIds.add(record.fromPlaceId);
    if (record.toPlaceId !== place.id) relatedIds.add(record.toPlaceId);
  }
  for (const ancestor of ancestors) relatedIds.add(ancestor.id);
  relatedIds.delete(place.id);
  const relatedPlaces =
    relatedIds.size > 0 ? await geo.findPlacesByIds(Array.from(relatedIds)) : [];
  const placesById = new Map(relatedPlaces.map((item) => [item.id, item]));
  const countryName = country ? country.name : '';
  const result: GeoPlaceRelationDTO[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    const relativeId = record.fromPlaceId === place.id ? record.toPlaceId : record.fromPlaceId;
    const relative = placesById.get(relativeId);
    if (!relative) continue;
    const direction: 'parent' | 'child' | 'related' =
      record.relationType === 'admin_parent'
        ? record.fromPlaceId === place.id
          ? 'parent'
          : 'child'
        : 'related';
    const key = `${direction}:${relativeId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(toGeoPlaceRelationDTO(record, relative, lookup.features, countryName, direction));
  }
  for (const ancestor of ancestors) {
    const summary = toGeoPlaceSummaryDTO(ancestor, lookup.features, countryName);
    const key = `parent:${ancestor.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `derived-${ancestor.id}`,
      relationType: 'admin_parent',
      direction: 'parent',
      place: summary,
    });
  }
  return result;
}

export class GetGeoPlaceUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(id: string): Promise<GeoPlaceDetailDTO> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Geographical place not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const lookup = await loadGeoLookup(this.geo);
    const props = place.toProps();
    const [country, ancestorsPlaces, namesPage] = await Promise.all([
      this.geo.findCountryByCode(props.countryCode),
      this.geo.findAncestorPlaces(place),
      this.geo.listPlaceNames(place.id, { page: 1, limit: 20 }),
    ]);
    const ancestors = toGeoAncestorDTO(country, ancestorsPlaces);
    const relations = await buildRelationDTOs(this.geo, place, ancestorsPlaces, lookup, country);
    return toGeoPlaceDetailDTO(
      place,
      lookup.features,
      country ? country.name : '',
      namesPage.items,
      namesPage.total,
      relations,
      ancestors,
    );
  }
}

export class GetGeoPlaceNamesUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(
    id: string,
    query: { page: number; limit: number },
  ): Promise<{ data: GeoPlaceNameDTO[]; meta: GeoPlaceListMetaDTO }> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Geographical place not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const page = await this.geo.listPlaceNames(id, query);
    return {
      data: page.items.map(toGeoPlaceNameDTO),
      meta: pageMeta(page.total, query.page, query.limit),
    };
  }
}

export class GetGeoPlaceRelationsUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(id: string): Promise<{ data: GeoPlaceRelationDTO[] }> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Geographical place not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const [lookup, country, ancestorPlaces] = await Promise.all([
      loadGeoLookup(this.geo),
      this.geo.findCountryByCode(place.toProps().countryCode),
      this.geo.findAncestorPlaces(place),
    ]);
    return {
      data: await buildRelationDTOs(this.geo, place, ancestorPlaces, lookup, country),
    };
  }
}

export class GetGeoPlaceChildrenUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(
    id: string,
    query: { page: number; limit: number; featureClass?: string },
  ): Promise<{ data: GeoPlaceSummaryDTO[]; meta: GeoPlaceListMetaDTO }> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Geographical place not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const [page, lookup] = await Promise.all([
      this.geo.listChildren({ placeId: id, ...query }),
      loadGeoLookup(this.geo),
    ]);
    return {
      data: page.items.map((item) =>
        toGeoPlaceSummaryDTO(
          item,
          lookup.features,
          lookup.countryNames.get(item.toProps().countryCode) ?? '',
        ),
      ),
      meta: pageMeta(page.total, query.page, query.limit),
    };
  }
}

export class GetGeoPlaceAncestorsUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(id: string): Promise<{ data: GeoAncestorDTO[] }> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Geographical place not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const [country, adminPlaces] = await Promise.all([
      this.geo.findCountryByCode(place.toProps().countryCode),
      this.geo.findAncestorPlaces(place),
    ]);
    return { data: toGeoAncestorDTO(country, adminPlaces) };
  }
}

export class ListCountriesUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(query: { q?: string; page: number; limit: number }): Promise<{
    data: CountryDTO[];
    meta: GeoPlaceListMetaDTO;
  }> {
    const result = await this.geo.listCountries(query);
    return {
      data: result.items.map(toCountryDTO),
      meta: pageMeta(result.total, query.page, query.limit),
    };
  }
}

export class GetCountryUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(id: string): Promise<CountryDTO> {
    const country = await this.geo.findCountryById(id);
    if (!country) {
      throw new NotFoundError('Country not found.', 'COUNTRY_NOT_FOUND');
    }
    return toCountryDTO(country);
  }
}

export class ListCountryAdministrativeAreasUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(
    countryId: string,
    query: { level: 1 | 2; parentAdmin1Code?: string; page: number; limit: number },
  ): Promise<{ data: GeoPlaceSummaryDTO[]; meta: GeoPlaceListMetaDTO }> {
    const country = await this.geo.findCountryById(countryId);
    if (!country) {
      throw new NotFoundError('Country not found.', 'COUNTRY_NOT_FOUND');
    }
    const [result, lookup] = await Promise.all([
      this.geo.listCountryAdministrativeAreas({
        countryCode: country.code,
        level: query.level,
        parentAdmin1Code: query.parentAdmin1Code,
        page: query.page,
        limit: query.limit,
      }),
      loadGeoLookup(this.geo),
    ]);
    return {
      data: result.items.map((item) => toGeoPlaceSummaryDTO(item, lookup.features, country.name)),
      meta: pageMeta(result.total, query.page, query.limit),
    };
  }
}

export class ListAdministrativeAreaChildrenUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(
    id: string,
    query: { page: number; limit: number; featureClass?: string },
  ): Promise<{ data: GeoPlaceSummaryDTO[]; meta: GeoPlaceListMetaDTO }> {
    const place = await this.geo.findPlaceById(id);
    if (!place) {
      throw new NotFoundError('Administrative area not found.', 'GEO_PLACE_NOT_FOUND');
    }
    const props = place.toProps();
    if (props.featureClass !== 'A') {
      throw new ValidationError(
        'Only administrative areas have administrative children.',
        'GEO_NOT_ADMINISTRATIVE',
      );
    }
    const [result, lookup] = await Promise.all([
      this.geo.listChildren({ placeId: id, ...query }),
      loadGeoLookup(this.geo),
    ]);
    return {
      data: result.items.map((item) =>
        toGeoPlaceSummaryDTO(
          item,
          lookup.features,
          lookup.countryNames.get(item.toProps().countryCode) ?? '',
        ),
      ),
      meta: pageMeta(result.total, query.page, query.limit),
    };
  }
}

export class ListFeatureClassesUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(): Promise<{ data: GeoFeatureClassDTO[] }> {
    const records: GeoFeatureClassRecord[] = await this.geo.listFeatureClasses();
    return { data: records.map(toGeoFeatureClassDTO) };
  }
}

export class ListFeatureCodesUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(featureClass?: string): Promise<{ data: GeoFeatureCodeDTO[] }> {
    const records: GeoFeatureCodeRecord[] = await this.geo.listFeatureCodes(featureClass);
    return { data: records.map(toGeoFeatureCodeDTO) };
  }
}
