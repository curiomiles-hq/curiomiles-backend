import type {
  GeoPlaceListMetaDTO,
  GeoPlaceNearbyDTO,
  GeoPlaceSearchItemDTO,
  GeoPlaceSummaryDTO,
} from '../../dtos/geo.dto.js';
import type { DestinationRepository } from '../../../domain/repositories/destination.repository.js';
import type {
  GeoPlaceFilters,
  GeoRepository,
} from '../../../domain/repositories/geo.repository.js';
import { loadGeoLookup } from '../../services/geo-lookup.js';
import {
  toGeoNearbyDTO,
  toGeoPlaceSummaryDTO,
  toGeoSearchItemDTO,
} from '../../mappers/geo.mapper.js';

export interface SearchGeoInput extends GeoPlaceFilters {
  page: number;
  limit: number;
  categoryId?: string;
}

export interface SearchGeoResult {
  data: GeoPlaceSearchItemDTO[];
  meta: GeoPlaceListMetaDTO;
}

function totalPages(total: number, limit: number): number {
  return total === 0 ? 0 : Math.ceil(total / limit);
}

export class SearchGeoUseCase {
  constructor(
    private readonly geo: GeoRepository,
    private readonly destinations: DestinationRepository,
  ) {}

  async execute(input: SearchGeoInput): Promise<SearchGeoResult> {
    let linkedPlaceIds: string[] | undefined;
    if (input.categoryId) {
      linkedPlaceIds = await this.destinations.findGeoPlaceIdsByDestinationCategory(
        input.categoryId,
      );
      if (linkedPlaceIds.length === 0) {
        return {
          data: [],
          meta: { page: input.page, limit: input.limit, total: 0, totalPages: 0, fuzzy: false },
        };
      }
    }
    const [result, lookup] = await Promise.all([
      this.geo.searchPlaces({ ...input, linkedPlaceIds }),
      loadGeoLookup(this.geo),
    ]);
    const data = result.items.map((item) =>
      toGeoSearchItemDTO(
        item.place,
        lookup.features,
        lookup.countryNames.get(item.place.toProps().countryCode) ?? '',
        item.score,
        item.matchedName,
      ),
    );
    return {
      data,
      meta: {
        page: input.page,
        limit: input.limit,
        total: result.total,
        totalPages: totalPages(result.total, input.limit),
        fuzzy: result.fuzzy,
      },
    };
  }
}

export class SuggestGeoUseCase {
  constructor(
    private readonly geo: GeoRepository,
    private readonly destinations: DestinationRepository,
  ) {}

  async execute(
    input: Omit<SearchGeoInput, 'page'> & { page?: number },
  ): Promise<{ data: GeoPlaceSearchItemDTO[] }> {
    const result = await new SearchGeoUseCase(this.geo, this.destinations).execute({
      ...input,
      page: 1,
      limit: Math.min(input.limit, 20),
    });
    return { data: result.data };
  }
}

export interface SearchNearbyInput {
  latitude: number;
  longitude: number;
  radiusKm: number;
  limit: number;
  featureClass?: string;
  featureCode?: string;
  countryCode?: string;
}

export class SearchNearbyGeoUseCase {
  constructor(private readonly geo: GeoRepository) {}

  async execute(input: SearchNearbyInput): Promise<{
    data: GeoPlaceNearbyDTO[];
    meta: { latitude: number; longitude: number; radiusKm: number; limit: number };
  }> {
    const [hits, lookup] = await Promise.all([
      this.geo.searchNearby(input),
      loadGeoLookup(this.geo),
    ]);
    return {
      data: hits.map((hit) =>
        toGeoNearbyDTO(
          hit.place,
          lookup.features,
          lookup.countryNames.get(hit.place.toProps().countryCode) ?? '',
          hit.distanceKm,
        ),
      ),
      meta: {
        latitude: input.latitude,
        longitude: input.longitude,
        radiusKm: input.radiusKm,
        limit: input.limit,
      },
    };
  }
}

export interface ListGeoPlacesInput extends GeoPlaceFilters {
  page: number;
  limit: number;
  categoryId?: string;
}

export class ListGeoPlacesUseCase {
  constructor(
    private readonly geo: GeoRepository,
    private readonly destinations: DestinationRepository,
  ) {}

  async execute(
    input: ListGeoPlacesInput,
  ): Promise<{ data: GeoPlaceSummaryDTO[]; meta: GeoPlaceListMetaDTO }> {
    if (input.q?.trim()) {
      const search = await new SearchGeoUseCase(this.geo, this.destinations).execute(input);
      return {
        data: search.data.map((item) => {
          const summary: Partial<GeoPlaceSearchItemDTO> = { ...item };
          delete summary.score;
          delete summary.matchedName;
          return summary as GeoPlaceSummaryDTO;
        }),
        meta: search.meta,
      };
    }
    if (input.categoryId) {
      const linkedPlaceIds = await this.destinations.findGeoPlaceIdsByDestinationCategory(
        input.categoryId,
      );
      if (linkedPlaceIds.length === 0) {
        return {
          data: [],
          meta: { page: input.page, limit: input.limit, total: 0, totalPages: 0 },
        };
      }
      const [result, lookup] = await Promise.all([
        this.geo.searchPlaces({ ...input, page: input.page, limit: input.limit, linkedPlaceIds }),
        loadGeoLookup(this.geo),
      ]);
      return {
        data: result.items.map((item) =>
          toGeoPlaceSummaryDTO(
            item.place,
            lookup.features,
            lookup.countryNames.get(item.place.toProps().countryCode) ?? '',
          ),
        ),
        meta: {
          page: input.page,
          limit: input.limit,
          total: result.total,
          totalPages: totalPages(result.total, input.limit),
          fuzzy: result.fuzzy,
        },
      };
    }
    const [result, lookup] = await Promise.all([
      this.geo.listPlaces({ ...input, page: input.page, limit: input.limit }),
      loadGeoLookup(this.geo),
    ]);
    const data = result.items.map((place) =>
      toGeoPlaceSummaryDTO(
        place,
        lookup.features,
        lookup.countryNames.get(place.toProps().countryCode) ?? '',
      ),
    );
    return {
      data,
      meta: {
        page: input.page,
        limit: input.limit,
        total: result.total,
        totalPages: totalPages(result.total, input.limit),
      },
    };
  }
}
