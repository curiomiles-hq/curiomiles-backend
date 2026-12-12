import type { Request, Response } from 'express';

import type { CreateRegionInput } from '../../../application/use-cases/reference/region.use-cases.js';
import type {
  CreateRegionUseCase,
  GetRegionUseCase,
  ListRegionCountriesUseCase,
  ListRegionsUseCase,
} from '../../../application/use-cases/reference/region.use-cases.js';
import type {
  GetCountryUseCase,
  ListCountriesUseCase,
  ListCountryCitiesUseCase,
} from '../../../application/use-cases/reference/country.use-cases.js';
import type {
  CreateCityUseCase,
  DeleteCityUseCase,
  FindNearbyCitiesUseCase,
  GetCityUseCase,
  ListCitiesUseCase,
  UpdateCityUseCase,
} from '../../../application/use-cases/reference/city.use-cases.js';
import type {
  CreateCurrencyUseCase,
  GetCurrencyUseCase,
  ListCurrenciesUseCase,
} from '../../../application/use-cases/reference/currency.use-cases.js';
import {
  createCitySchema,
  createCurrencySchema,
  createRegionSchema,
  idParamsSchema,
  listCitiesQuerySchema,
  listCountriesQuerySchema,
  listCurrenciesQuerySchema,
  listRegionsQuerySchema,
  nearbyCitiesQuerySchema,
  updateCitySchema,
} from '../schemas/reference.schemas.js';

export class RegionController {
  constructor(
    private readonly listRegions: ListRegionsUseCase,
    private readonly getRegion: GetRegionUseCase,
    private readonly listRegionCountries: ListRegionCountriesUseCase,
    private readonly createRegion: CreateRegionUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listRegionsQuerySchema.parse(request.query);
    const result = await this.listRegions.execute({
      type: query.type,
      search: query.q,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const region = await this.getRegion.execute(id);

    response.status(200).json({ data: region });
  };

  listCountries = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const query = listCountriesQuerySchema.parse(request.query);
    const result = await this.listRegionCountries.execute(id, {
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createRegionSchema.parse(request.body) as CreateRegionInput;
    const region = await this.createRegion.execute(input);

    response.status(201).json({ data: region });
  };
}

export class CountryController {
  constructor(
    private readonly listCountries: ListCountriesUseCase,
    private readonly getCountry: GetCountryUseCase,
    private readonly listCountryCities: ListCountryCitiesUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listCountriesQuerySchema.parse(request.query);
    const result = await this.listCountries.execute({
      region: query.region,
      subregion: query.subregion,
      search: query.q,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const country = await this.getCountry.execute(id);

    response.status(200).json({ data: country });
  };

  listCities = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const query = listCitiesQuerySchema.parse(request.query);
    const result = await this.listCountryCities.execute(id, {
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };
}

export class CityController {
  constructor(
    private readonly listCities: ListCitiesUseCase,
    private readonly getCity: GetCityUseCase,
    private readonly findNearbyCities: FindNearbyCitiesUseCase,
    private readonly createCity: CreateCityUseCase,
    private readonly updateCity: UpdateCityUseCase,
    private readonly deleteCity: DeleteCityUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listCitiesQuerySchema.parse(request.query);
    const result = await this.listCities.execute({
      country: query.country,
      region: query.region,
      subregion: query.subregion,
      admin1: query.admin1,
      search: query.q,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const city = await this.getCity.execute(id);

    response.status(200).json({ data: city });
  };

  nearby = async (request: Request, response: Response): Promise<void> => {
    const query = nearbyCitiesQuerySchema.parse(request.query);
    const result = await this.findNearbyCities.execute(query);

    response.status(200).json(result);
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createCitySchema.parse(request.body);
    const city = await this.createCity.execute(input);

    response.status(201).json({ data: city });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateCitySchema.parse(request.body);
    const city = await this.updateCity.execute(id, input);

    response.status(200).json({ data: city });
  };

  delete = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deleteCity.execute(id);

    response.status(204).send();
  };
}

export class CurrencyController {
  constructor(
    private readonly listCurrencies: ListCurrenciesUseCase,
    private readonly getCurrency: GetCurrencyUseCase,
    private readonly createCurrency: CreateCurrencyUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listCurrenciesQuerySchema.parse(request.query);
    const result = await this.listCurrencies.execute({
      search: query.q,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const currency = await this.getCurrency.execute(id);

    response.status(200).json({ data: currency });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createCurrencySchema.parse(request.body);
    const currency = await this.createCurrency.execute(input);

    response.status(201).json({ data: currency });
  };
}
