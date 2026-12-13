import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';

import type { GoogleIdentityVerifier } from '../../src/application/ports/google-identity-verifier.port.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  CrmFreshLeadModel,
  CrmOpportunityModel,
} from '../../src/infrastructure/database/mongoose/models/crm.models.js';
import { serviceInventoryModelList } from '../../src/infrastructure/database/mongoose/models/service-inventory.models.js';
import {
  TripBatchModel,
  TripCostingModel,
} from '../../src/infrastructure/database/mongoose/models/trip-departure.models.js';
import { TripModel } from '../../src/infrastructure/database/mongoose/models/trip.models.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import {
  CityReferenceModel,
  CountryReferenceModel,
  CurrencyReferenceModel,
  CustomCityModel,
  CustomCurrencyModel,
  CustomRegionModel,
  RegionReferenceModel,
} from '../../src/infrastructure/database/mongoose/models/reference.models.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import {
  cityFixtures,
  countryFixtures,
  currencyFixtures,
  regionFixtures,
} from './reference-fixtures.js';

export interface IntegrationContext {
  mongo: MongoMemoryServer;
  app: Express;
}

export interface IntegrationOptions {
  googleIdentityVerifier?: GoogleIdentityVerifier;
}

export async function createIntegrationContext(
  options: IntegrationOptions = {},
): Promise<IntegrationContext> {
  const mongo = await MongoMemoryServer.create();
  const env = loadEnv({
    ...process.env,
    NODE_ENV: 'test',
    MONGODB_URL: mongo.getUri(),
    MONGODB_DB_NAME: 'curiomiles_test',
    LOG_LEVEL: 'silent',
    JWT_SECRET: 'integration-test-secret-at-least-32-characters',
    JWT_EXPIRES_IN: '1h',
  });

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  await Promise.all([
    CrmFreshLeadModel.init(),
    CrmOpportunityModel.init(),
    TripModel.init(),
    TripCostingModel.init(),
    TripBatchModel.init(),
    ...serviceInventoryModelList.map((model) => model.init()),
  ]);
  await seedReferenceData();
  await resetAppData();

  const app = createApp({
    env,
    logger: createLogger(env),
    container: buildContainer(env, {
      googleIdentityVerifier: options.googleIdentityVerifier,
    }),
  });

  return { mongo, app };
}

export async function closeIntegrationContext(context: IntegrationContext): Promise<void> {
  await disconnectFromDatabase();
  await context.mongo.stop();
}

export async function seedReferenceData(): Promise<void> {
  await Promise.all([
    RegionReferenceModel.deleteMany({}),
    CountryReferenceModel.deleteMany({}),
    CurrencyReferenceModel.deleteMany({}),
    CityReferenceModel.deleteMany({}),
  ]);

  await Promise.all([
    RegionReferenceModel.insertMany(regionFixtures),
    CountryReferenceModel.insertMany(countryFixtures),
    CurrencyReferenceModel.insertMany(currencyFixtures),
    CityReferenceModel.insertMany(cityFixtures),
  ]);
}

export async function resetAppData(): Promise<void> {
  await Promise.all([
    CustomRegionModel.deleteMany({}),
    CustomCurrencyModel.deleteMany({}),
    CustomCityModel.deleteMany({}),
    CrmFreshLeadModel.deleteMany({}),
    CrmOpportunityModel.deleteMany({}),
    TripModel.deleteMany({}),
    TripCostingModel.deleteMany({}),
    TripBatchModel.deleteMany({}),
    ...serviceInventoryModelList.map((model) => model.deleteMany({})),
  ]);
}
