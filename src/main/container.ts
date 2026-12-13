import type { RequestHandler } from 'express';

import {
  AddLeadActivityUseCase,
  AddLeadBookingUseCase,
  AddLeadNoteUseCase,
  CreateFreshLeadUseCase,
  GetFreshLeadUseCase,
  ListCrmAssigneesUseCase,
  ListFreshLeadsUseCase,
  ListFreshLeadUtmOptionsUseCase,
  UpdateFreshLeadUseCase,
} from '../application/use-cases/crm/fresh-lead.use-cases.js';
import {
  CreateOpportunityUseCase,
  ListOpportunitiesUseCase,
} from '../application/use-cases/crm/opportunity.use-cases.js';
import { GetSalesPerformanceUseCase } from '../application/use-cases/crm/sales-performance.use-case.js';
import {
  CreateServiceInventoryUseCase,
  GetServiceInventoryUseCase,
  ListServiceInventoryDestinationsUseCase,
  ListServiceInventoryUseCase,
  UpdateServiceInventoryUseCase,
} from '../application/use-cases/services/service-inventory.use-cases.js';
import {
  CreateTripBatchUseCase,
  DeleteTripBatchUseCase,
  GetTripCostingUseCase,
  ListTripBatchesUseCase,
  ReplicateTripCostingUseCase,
  UpdateTripBatchUseCase,
  UpdateTripCostingUseCase,
} from '../application/use-cases/departures/trip-departure.use-cases.js';
import {
  CreateTripUseCase,
  GetTripUseCase,
  ListTripsUseCase,
  UpdateTripUseCase,
} from '../application/use-cases/trips/trip.use-cases.js';
import {
  ChangeInternalPasswordUseCase,
  GetCurrentInternalUserUseCase,
  LoginInternalUserUseCase,
  LoginWithGoogleUseCase,
  VerifyInternalAccessTokenUseCase,
} from '../application/use-cases/internal-access/auth.use-cases.js';
import {
  CreateDepartmentUseCase,
  DeactivateDepartmentUseCase,
  GetDepartmentUseCase,
  ListDepartmentsUseCase,
  UpdateDepartmentUseCase,
} from '../application/use-cases/internal-access/department.use-cases.js';
import {
  CreateDesignationUseCase,
  DeactivateDesignationUseCase,
  GetDesignationUseCase,
  ListDesignationsUseCase,
  UpdateDesignationUseCase,
} from '../application/use-cases/internal-access/designation.use-cases.js';
import {
  CreateInternalGroupUseCase,
  DeactivateInternalGroupUseCase,
  GetInternalGroupUseCase,
  ListInternalGroupsUseCase,
  UpdateInternalGroupUseCase,
} from '../application/use-cases/internal-access/group.use-cases.js';
import {
  CreateInternalUserUseCase,
  DeactivateInternalUserUseCase,
  GetInternalUserUseCase,
  ListInternalUsersUseCase,
  ResetInternalUserPasswordUseCase,
  UpdateInternalUserUseCase,
} from '../application/use-cases/internal-access/internal-user.use-cases.js';
import {
  CreateInternalRoleUseCase,
  DeactivateInternalRoleUseCase,
  GetInternalRoleUseCase,
  ListInternalRolesUseCase,
  ListPermissionCatalogUseCase,
  UpdateInternalRoleUseCase,
} from '../application/use-cases/internal-access/role.use-cases.js';
import {
  CreateCityUseCase,
  DeleteCityUseCase,
  FindNearbyCitiesUseCase,
  GetCityUseCase,
  ListCitiesUseCase,
  UpdateCityUseCase,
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
import { GetUserByIdUseCase } from '../application/use-cases/users/get-user-by-id.use-case.js';
import { ListUsersUseCase } from '../application/use-cases/users/list-users.use-case.js';
import { RegisterUserUseCase } from '../application/use-cases/users/register-user.use-case.js';
import { InternalAccessReferenceResolver } from '../application/services/internal-access-reference.resolver.js';
import { InternalAccessResolver } from '../application/services/internal-access.resolver.js';
import type { GoogleIdentityVerifier } from '../application/ports/google-identity-verifier.port.js';
import { GoogleAuthLibraryIdentityVerifier } from '../infrastructure/auth/google-auth-library-identity-verifier.js';
import { JoseTokenService } from '../infrastructure/auth/jose-token-service.js';
import type { Env } from '../infrastructure/config/env.js';
import { ScryptPasswordHasher } from '../infrastructure/crypto/scrypt-password-hasher.js';
import { MongooseCityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-city.repository.js';
import { MongooseCountryRepository } from '../infrastructure/database/mongoose/repositories/mongoose-country.repository.js';
import { MongooseCurrencyRepository } from '../infrastructure/database/mongoose/repositories/mongoose-currency.repository.js';
import { MongooseDepartmentRepository } from '../infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongooseInternalGroupRepository } from '../infrastructure/database/mongoose/repositories/mongoose-internal-group.repository.js';
import { MongooseInternalRoleRepository } from '../infrastructure/database/mongoose/repositories/mongoose-internal-role.repository.js';
import { MongooseInternalUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-internal-user.repository.js';
import { MongooseRegionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-region.repository.js';
import { MongooseServiceInventoryRepository } from '../infrastructure/database/mongoose/repositories/mongoose-service-inventory.repository.js';
import { MongooseTripBatchRepository } from '../infrastructure/database/mongoose/repositories/mongoose-trip-batch.repository.js';
import { MongooseTripCostingRepository } from '../infrastructure/database/mongoose/repositories/mongoose-trip-costing.repository.js';
import { MongooseTripRepository } from '../infrastructure/database/mongoose/repositories/mongoose-trip.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { MongooseFreshLeadRepository } from '../infrastructure/database/mongoose/repositories/crm/mongoose-fresh-lead.repository.js';
import { MongooseOpportunityRepository } from '../infrastructure/database/mongoose/repositories/crm/mongoose-opportunity.repository.js';
import { MongooseSalesPerformanceRepository } from '../infrastructure/database/mongoose/repositories/crm/mongoose-sales-performance.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import {
  CrmInternalController,
  CrmLeadIntakeController,
} from '../presentation/http/controllers/crm.controller.js';
import { InternalAuthController } from '../presentation/http/controllers/internal-auth.controller.js';
import {
  DepartmentController,
  DesignationController,
} from '../presentation/http/controllers/internal-org.controller.js';
import {
  InternalGroupController,
  InternalRoleController,
} from '../presentation/http/controllers/internal-policy.controller.js';
import { InternalUserController } from '../presentation/http/controllers/internal-user.controller.js';
import { ServiceInventoryController } from '../presentation/http/controllers/service-inventory.controller.js';
import { TripController } from '../presentation/http/controllers/trip.controller.js';
import { TripDepartureController } from '../presentation/http/controllers/trip-departure.controller.js';
import {
  CityController,
  CountryController,
  CurrencyController,
  RegionController,
} from '../presentation/http/controllers/reference.controller.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';
import { createInternalAuthMiddleware } from '../presentation/http/middlewares/internal-auth.middleware.js';
import type { InternalAccessControllers } from '../presentation/http/routes/internal.routes.js';

export interface ContainerOverrides {
  googleIdentityVerifier?: GoogleIdentityVerifier;
}

export interface Container {
  userController: UserController;
  regionController: RegionController;
  countryController: CountryController;
  cityController: CityController;
  currencyController: CurrencyController;
  crmLeadIntakeController: CrmLeadIntakeController;
  internalControllers: InternalAccessControllers;
  internalAuthMiddleware: RequestHandler;
}

/**
 * Composition root: the only place where ports are wired to concrete
 * adapters. Swapping Mongoose for another store means changing this file
 * plus a new repository implementation — nothing in domain/application.
 */
export function buildContainer(env: Env, overrides: ContainerOverrides = {}): Container {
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
    new UpdateCityUseCase(cityRepository, countryRepository),
    new DeleteCityUseCase(cityRepository),
  );

  const currencyController = new CurrencyController(
    new ListCurrenciesUseCase(currencyRepository),
    new GetCurrencyUseCase(currencyRepository),
    new CreateCurrencyUseCase(currencyRepository),
  );

  const internalUserRepository = new MongooseInternalUserRepository();
  const freshLeadRepository = new MongooseFreshLeadRepository();
  const opportunityRepository = new MongooseOpportunityRepository();
  const salesPerformanceRepository = new MongooseSalesPerformanceRepository();
  const tripRepository = new MongooseTripRepository();

  const crmLeadIntakeController = new CrmLeadIntakeController(
    new CreateFreshLeadUseCase(freshLeadRepository, idGenerator),
  );
  const crmInternalController = new CrmInternalController(
    new ListFreshLeadsUseCase(freshLeadRepository),
    new ListFreshLeadUtmOptionsUseCase(freshLeadRepository),
    new GetFreshLeadUseCase(freshLeadRepository),
    new UpdateFreshLeadUseCase(freshLeadRepository, internalUserRepository),
    new AddLeadActivityUseCase(freshLeadRepository, idGenerator),
    new AddLeadNoteUseCase(freshLeadRepository, idGenerator),
    new AddLeadBookingUseCase(freshLeadRepository, tripRepository, idGenerator),
    new ListCrmAssigneesUseCase(internalUserRepository),
    new CreateOpportunityUseCase(opportunityRepository, freshLeadRepository, idGenerator),
    new ListOpportunitiesUseCase(opportunityRepository),
    new GetSalesPerformanceUseCase(salesPerformanceRepository),
  );

  const serviceInventoryRepository = new MongooseServiceInventoryRepository();
  const serviceInventoryController = new ServiceInventoryController(
    new ListServiceInventoryUseCase(serviceInventoryRepository),
    new ListServiceInventoryDestinationsUseCase(serviceInventoryRepository),
    new GetServiceInventoryUseCase(serviceInventoryRepository),
    new CreateServiceInventoryUseCase(
      serviceInventoryRepository,
      cityRepository,
      countryRepository,
      regionRepository,
      idGenerator,
    ),
    new UpdateServiceInventoryUseCase(
      serviceInventoryRepository,
      cityRepository,
      countryRepository,
      regionRepository,
    ),
  );

  const tripCostingRepository = new MongooseTripCostingRepository();
  const tripBatchRepository = new MongooseTripBatchRepository();
  const tripController = new TripController(
    new ListTripsUseCase(tripRepository),
    new GetTripUseCase(tripRepository),
    new CreateTripUseCase(
      tripRepository,
      cityRepository,
      countryRepository,
      regionRepository,
      idGenerator,
    ),
    new UpdateTripUseCase(
      tripRepository,
      cityRepository,
      countryRepository,
      regionRepository,
      idGenerator,
    ),
  );
  const tripDepartureController = new TripDepartureController(
    new GetTripCostingUseCase(tripRepository, tripCostingRepository),
    new UpdateTripCostingUseCase(
      tripRepository,
      tripCostingRepository,
      serviceInventoryRepository,
      idGenerator,
    ),
    new ListTripBatchesUseCase(tripRepository, tripBatchRepository),
    new CreateTripBatchUseCase(
      tripRepository,
      tripCostingRepository,
      tripBatchRepository,
      serviceInventoryRepository,
      idGenerator,
    ),
    new UpdateTripBatchUseCase(
      tripRepository,
      tripBatchRepository,
      serviceInventoryRepository,
      idGenerator,
    ),
    new DeleteTripBatchUseCase(tripRepository, tripBatchRepository),
    new ReplicateTripCostingUseCase(
      tripRepository,
      tripCostingRepository,
      tripBatchRepository,
      idGenerator,
    ),
  );

  const departmentRepository = new MongooseDepartmentRepository();
  const designationRepository = new MongooseDesignationRepository();
  const internalRoleRepository = new MongooseInternalRoleRepository();
  const internalGroupRepository = new MongooseInternalGroupRepository();

  const accessResolver = new InternalAccessResolver(
    internalRoleRepository,
    internalGroupRepository,
  );
  const accessReferences = new InternalAccessReferenceResolver(
    departmentRepository,
    designationRepository,
    internalRoleRepository,
    internalGroupRepository,
  );
  const tokenService = new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const googleIdentities =
    overrides.googleIdentityVerifier ?? new GoogleAuthLibraryIdentityVerifier(env.GOOGLE_CLIENT_ID);

  const verifyAccessTokenUseCase = new VerifyInternalAccessTokenUseCase(
    internalUserRepository,
    tokenService,
    accessResolver,
  );
  const internalAuthMiddleware = createInternalAuthMiddleware(verifyAccessTokenUseCase);

  const internalAuthController = new InternalAuthController(
    new LoginInternalUserUseCase(
      internalUserRepository,
      passwordHasher,
      tokenService,
      accessResolver,
    ),
    new GetCurrentInternalUserUseCase(internalUserRepository, accessResolver),
    new ChangeInternalPasswordUseCase(internalUserRepository, passwordHasher),
    new LoginWithGoogleUseCase(
      googleIdentities,
      internalUserRepository,
      internalRoleRepository,
      passwordHasher,
      idGenerator,
      tokenService,
      accessResolver,
      env.GOOGLE_ALLOWED_DOMAIN,
      env.GOOGLE_ADMIN_EMAIL,
    ),
  );

  const internalUserController = new InternalUserController(
    new ListInternalUsersUseCase(internalUserRepository),
    new GetInternalUserUseCase(
      internalUserRepository,
      departmentRepository,
      designationRepository,
      accessResolver,
    ),
    new CreateInternalUserUseCase(
      internalUserRepository,
      departmentRepository,
      designationRepository,
      accessReferences,
      accessResolver,
      passwordHasher,
      idGenerator,
    ),
    new UpdateInternalUserUseCase(
      internalUserRepository,
      departmentRepository,
      designationRepository,
      accessReferences,
      accessResolver,
    ),
    new ResetInternalUserPasswordUseCase(internalUserRepository, passwordHasher),
    new DeactivateInternalUserUseCase(internalUserRepository),
  );

  const departmentController = new DepartmentController(
    new ListDepartmentsUseCase(departmentRepository),
    new GetDepartmentUseCase(departmentRepository),
    new CreateDepartmentUseCase(departmentRepository, idGenerator),
    new UpdateDepartmentUseCase(departmentRepository),
    new DeactivateDepartmentUseCase(departmentRepository),
  );

  const designationController = new DesignationController(
    new ListDesignationsUseCase(designationRepository),
    new GetDesignationUseCase(designationRepository),
    new CreateDesignationUseCase(designationRepository, idGenerator),
    new UpdateDesignationUseCase(designationRepository),
    new DeactivateDesignationUseCase(designationRepository),
  );

  const internalRoleController = new InternalRoleController(
    new ListInternalRolesUseCase(internalRoleRepository),
    new GetInternalRoleUseCase(internalRoleRepository),
    new CreateInternalRoleUseCase(internalRoleRepository, idGenerator),
    new UpdateInternalRoleUseCase(internalRoleRepository),
    new DeactivateInternalRoleUseCase(internalRoleRepository),
    new ListPermissionCatalogUseCase(),
  );

  const internalGroupController = new InternalGroupController(
    new ListInternalGroupsUseCase(internalGroupRepository),
    new GetInternalGroupUseCase(internalGroupRepository),
    new CreateInternalGroupUseCase(internalGroupRepository, accessReferences, idGenerator),
    new UpdateInternalGroupUseCase(internalGroupRepository, accessReferences),
    new DeactivateInternalGroupUseCase(internalGroupRepository),
  );

  return {
    userController: new UserController(registerUserUseCase, getUserByIdUseCase, listUsersUseCase),
    regionController,
    countryController,
    cityController,
    currencyController,
    crmLeadIntakeController,
    internalControllers: {
      auth: internalAuthController,
      users: internalUserController,
      departments: departmentController,
      designations: designationController,
      roles: internalRoleController,
      groups: internalGroupController,
      crm: crmInternalController,
      trips: tripController,
      departures: tripDepartureController,
      serviceInventory: serviceInventoryController,
    },
    internalAuthMiddleware,
  };
}
