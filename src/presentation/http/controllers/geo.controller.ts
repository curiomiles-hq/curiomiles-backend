import type { RequestHandler } from 'express';
import type {
  ListAdministrativeAreaChildrenUseCase,
  ListCountriesUseCase,
  ListCountryAdministrativeAreasUseCase,
  ListFeatureClassesUseCase,
  ListFeatureCodesUseCase,
  GetCountryUseCase,
} from '../../../application/use-cases/geo/geo-details.use-cases.js';
import type {
  GetGeoPlaceUseCase,
  GetGeoPlaceAncestorsUseCase,
  GetGeoPlaceChildrenUseCase,
  GetGeoPlaceNamesUseCase,
  GetGeoPlaceRelationsUseCase,
} from '../../../application/use-cases/geo/geo-details.use-cases.js';
import type {
  ListGeoPlacesUseCase,
  SearchGeoUseCase,
  SearchNearbyGeoUseCase,
  SuggestGeoUseCase,
} from '../../../application/use-cases/geo/geo-search.use-cases.js';
import {
  countryAdminAreasQuerySchema,
  featureCodesQuerySchema,
  geoChildrenQuerySchema,
  geoIdParamSchema,
  geoNamesQuerySchema,
  listCountriesQuerySchema,
  listGeoPlacesQuerySchema,
  nearbyGeoQuerySchema,
  searchGeoQuerySchema,
  suggestGeoQuerySchema,
} from '../schemas/geo.schemas.js';

export class GeoController {
  constructor(
    private readonly searchGeo: SearchGeoUseCase,
    private readonly suggestGeo: SuggestGeoUseCase,
    private readonly nearbyGeo: SearchNearbyGeoUseCase,
    private readonly listPlaces: ListGeoPlacesUseCase,
    private readonly getPlace: GetGeoPlaceUseCase,
    private readonly getChildren: GetGeoPlaceChildrenUseCase,
    private readonly getAncestors: GetGeoPlaceAncestorsUseCase,
    private readonly getRelations: GetGeoPlaceRelationsUseCase,
    private readonly getNames: GetGeoPlaceNamesUseCase,
    private readonly listCountries: ListCountriesUseCase,
    private readonly getCountry: GetCountryUseCase,
    private readonly listCountryAreas: ListCountryAdministrativeAreasUseCase,
    private readonly listAdminChildren: ListAdministrativeAreaChildrenUseCase,
    private readonly listFeatureClasses: ListFeatureClassesUseCase,
    private readonly listFeatureCodes: ListFeatureCodesUseCase,
  ) {}

  search: RequestHandler = async (request, response) => {
    const query = searchGeoQuerySchema.parse(request.query);
    response.status(200).json(await this.searchGeo.execute(query));
  };

  suggest: RequestHandler = async (request, response) => {
    const query = suggestGeoQuerySchema.parse(request.query);
    response.status(200).json(await this.suggestGeo.execute(query));
  };

  nearby: RequestHandler = async (request, response) => {
    const query = nearbyGeoQuerySchema.parse(request.query);
    response.status(200).json(
      await this.nearbyGeo.execute({
        latitude: query.latitude,
        longitude: query.longitude,
        radiusKm: query.radiusKm,
        limit: query.limit,
        featureClass: query.featureClass,
        featureCode: query.featureCode,
        countryCode: query.countryCode,
      }),
    );
  };

  list: RequestHandler = async (request, response) => {
    const query = listGeoPlacesQuerySchema.parse(request.query);
    response.status(200).json(await this.listPlaces.execute(query));
  };

  detail: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.getPlace.execute(id) });
  };

  children: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    const query = geoChildrenQuerySchema.parse(request.query);
    response.status(200).json(await this.getChildren.execute(id, query));
  };

  ancestors: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    response.status(200).json(await this.getAncestors.execute(id));
  };

  relations: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    response.status(200).json(await this.getRelations.execute(id));
  };

  names: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    const query = geoNamesQuerySchema.parse(request.query);
    response.status(200).json(await this.getNames.execute(id, query));
  };

  countries: RequestHandler = async (request, response) => {
    const query = listCountriesQuerySchema.parse(request.query);
    response.status(200).json(await this.listCountries.execute(query));
  };

  countryDetail: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.getCountry.execute(id) });
  };

  countryAreas: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    const query = countryAdminAreasQuerySchema.parse(request.query);
    response.status(200).json(
      await this.listCountryAreas.execute(id, {
        level: query.level === 2 ? 2 : 1,
        parentAdmin1Code: query.parentAdmin1Code,
        page: query.page,
        limit: query.limit,
      }),
    );
  };

  adminChildren: RequestHandler = async (request, response) => {
    const { id } = geoIdParamSchema.parse(request.params);
    const query = geoChildrenQuerySchema.parse(request.query);
    response.status(200).json(await this.listAdminChildren.execute(id, query));
  };

  featureClasses: RequestHandler = async (_request, response) => {
    response.status(200).json(await this.listFeatureClasses.execute());
  };

  featureCodes: RequestHandler = async (request, response) => {
    const query = featureCodesQuerySchema.parse(request.query);
    response.status(200).json(await this.listFeatureCodes.execute(query.featureClass));
  };
}
