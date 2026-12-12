import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { DestinationModel } from '../infrastructure/database/mongoose/models/destination.model.js';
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
      DestinationModel.syncIndexes(),
      CustomRegionModel.syncIndexes(),
      CustomCurrencyModel.syncIndexes(),
      CustomCityModel.syncIndexes(),
    ]);

    logger.info(
      'Indexes synchronized for destinations, custom_regions, custom_currencies, and custom_cities.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to set up indexes.', error);
  process.exit(1);
});
