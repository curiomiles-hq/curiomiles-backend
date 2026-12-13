import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import {
  DepartmentModel,
  DesignationModel,
  InternalGroupModel,
  InternalRoleModel,
  InternalUserModel,
} from '../infrastructure/database/mongoose/models/access.models.js';
import {
  CrmFreshLeadModel,
  CrmOpportunityModel,
} from '../infrastructure/database/mongoose/models/crm.models.js';
import { serviceInventoryModelList } from '../infrastructure/database/mongoose/models/service-inventory.models.js';
import {
  TripBatchModel,
  TripCostingModel,
} from '../infrastructure/database/mongoose/models/trip-departure.models.js';
import { TripModel } from '../infrastructure/database/mongoose/models/trip.models.js';
import {
  CustomCityModel,
  CustomCurrencyModel,
  CustomRegionModel,
} from '../infrastructure/database/mongoose/models/reference.models.js';
import { createLogger } from '../infrastructure/logging/logger.js';

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when configuration comes from the process environment.
  }

  const env = loadEnv();
  const logger = createLogger(env);

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });

  try {
    await Promise.all([
      CustomRegionModel.syncIndexes(),
      CustomCurrencyModel.syncIndexes(),
      CustomCityModel.syncIndexes(),
      DepartmentModel.syncIndexes(),
      DesignationModel.syncIndexes(),
      InternalRoleModel.syncIndexes(),
      InternalGroupModel.syncIndexes(),
      InternalUserModel.syncIndexes(),
      CrmFreshLeadModel.syncIndexes(),
      CrmOpportunityModel.syncIndexes(),
      TripModel.syncIndexes(),
      TripCostingModel.syncIndexes(),
      TripBatchModel.syncIndexes(),
      ...serviceInventoryModelList.map((model) => model.syncIndexes()),
    ]);

    logger.info(
      'Indexes synchronized for custom reference, internal access, CRM, trips, departures/costing, and service inventory.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to set up indexes.', error);
  process.exit(1);
});
