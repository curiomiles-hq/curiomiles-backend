import { CreateDestinationUseCase } from '../application/use-cases/destinations/create-destination.use-case.js';
import { DeleteDestinationUseCase } from '../application/use-cases/destinations/delete-destination.use-case.js';
import { GetDestinationUseCase } from '../application/use-cases/destinations/get-destination.use-case.js';
import { ListDestinationsUseCase } from '../application/use-cases/destinations/list-destinations.use-case.js';
import { UpdateDestinationUseCase } from '../application/use-cases/destinations/update-destination.use-case.js';
import {
  CreateCityUseCase,
  FindNearbyCitiesUseCase,
  GetCityUseCase,
  ListCitiesUseCase,
} from '../application/use-cases/reference/city.use-cases.js';
import {
  GetCountryUseCase,
  ListCountriesUseCase,
  ListCountryCitiesUseCase,
} from '../application/use-cases/reference/country.use-cases.js';
import {
  CreateCurrencyUseCase,
  GetCurrencyUseCase,
  ListCurrenciesUseCase,
} from '../application/use-cases/reference/currency.use-cases.js';
import {
  CreateRegionUseCase,
  GetRegionUseCase,
  ListRegionCountriesUseCase,
  ListRegionsUseCase,
} from '../application/use-cases/reference/region.use-cases.js';
import { DestinationReferenceResolver } from '../application/services/destination-reference.resolver.js';
import { GetUserByIdUseCase } from '../application/use-cases/users/get-user-by-id.use-case.js';
import { ListUsersUseCase } from '../application/use-cases/users/list-users.use-case.js';
import { RegisterUserUseCase } from '../application/use-cases/users/register-user.use-case.js';
import { ScryptPasswordHasher } from '../infrastructure/crypto/scrypt-password-hasher.js';
import { MongooseCityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-city.repository.js';
import { MongooseCountryRepository } from '../infrastructure/database/mongoose/repositories/mongoose-country.repository.js';
import { MongooseCurrencyRepository } from '../infrastructure/database/mongoose/repositories/mongoose-currency.repository.js';
import { MongooseDestinationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { MongooseRegionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-region.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { DestinationController } from '../presentation/http/controllers/destination.controller.js';
import {
  CityController,
  CountryController,
  CurrencyController,
  RegionController,
} from '../presentation/http/controllers/reference.controller.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';

export interface Container {
  userController: UserController;
  regionController: RegionController;
  countryController: CountryController;
  cityController: CityController;
  currencyController: CurrencyController;
  destinationController: DestinationController;
}

/**
 * Composition root: the only place where ports are wired to concrete
 * adapters. Swapping Mongoose for another store means changing this file
 * plus a new repository implementation — nothing in domain/application.
 */
export function buildContainer(): Container {
  const idGenerator = new CryptoIdGenerator();

  const userRepository = new MongooseUserRepository();
  const passwordHasher = new ScryptPasswordHasher();

  const registerUserUseCase = new RegisterUserUseCase(userRepository, passwordHasher, idGenerator);
  const getUserByIdUseCase = new GetUserByIdUseCase(userRepository);
  const listUsersUseCase = new ListUsersUseCase(userRepository);

  const regionRepository = new MongooseRegionRepository();
  const countryRepository = new MongooseCountryRepository();
  const currencyRepository = new MongooseCurrencyRepository();
  const cityRepository = new MongooseCityRepository();
  const destinationRepository = new MongooseDestinationRepository();

  const referenceResolver = new DestinationReferenceResolver(
    countryRepository,
    cityRepository,
    regionRepository,
  );

  const regionController = new RegionController(
    new ListRegionsUseCase(regionRepository),
    new GetRegionUseCase(regionRepository),
    new ListRegionCountriesUseCase(regionRepository, countryRepository),
    new CreateRegionUseCase(regionRepository),
  );

  const countryController = new CountryController(
    new ListCountriesUseCase(countryRepository),
    new GetCountryUseCase(countryRepository),
    new ListCountryCitiesUseCase(countryRepository, cityRepository),
  );

  const cityController = new CityController(
    new ListCitiesUseCase(cityRepository),
    new GetCityUseCase(cityRepository, countryRepository, regionRepository, currencyRepository),
    new FindNearbyCitiesUseCase(cityRepository),
    new CreateCityUseCase(cityRepository, countryRepository, idGenerator),
  );

  const currencyController = new CurrencyController(
    new ListCurrenciesUseCase(currencyRepository),
    new GetCurrencyUseCase(currencyRepository),
    new CreateCurrencyUseCase(currencyRepository),
  );

  const destinationController = new DestinationController(
    new CreateDestinationUseCase(destinationRepository, referenceResolver, idGenerator),
    new GetDestinationUseCase(destinationRepository),
    new ListDestinationsUseCase(destinationRepository),
    new UpdateDestinationUseCase(destinationRepository, referenceResolver),
    new DeleteDestinationUseCase(destinationRepository),
  );

  return {
    userController: new UserController(registerUserUseCase, getUserByIdUseCase, listUsersUseCase),
    regionController,
    countryController,
    cityController,
    currencyController,
    destinationController,
  };
}
