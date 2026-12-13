import mongoose from 'mongoose';

import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import {
  serviceInventoryModelList,
  serviceInventoryModels,
  type ServiceInventoryDocument,
} from '../infrastructure/database/mongoose/models/service-inventory.models.js';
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
  await Promise.all(serviceInventoryModelList.map((model) => model.init()));

  try {
    const database = mongoose.connection.db;
    if (!database) {
      throw new Error('MongoDB connection is not ready.');
    }

    const legacy = database.collection<ServiceInventoryDocument>('service_inventory');
    const documents = await legacy.find({}).toArray();
    let migrated = 0;
    let skipped = 0;

    for (const document of documents) {
      const model = serviceInventoryModels[document.type];
      if (!model) {
        skipped += 1;
        continue;
      }

      const { _id, ...rest } = document;
      const result = await model
        .updateOne({ _id }, { $setOnInsert: rest }, { upsert: true })
        .exec();

      if (result.upsertedCount > 0) {
        migrated += 1;
      } else {
        skipped += 1;
      }
    }

    logger.info(
      { migrated, skipped, total: documents.length },
      'Service inventory collection migration complete.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to migrate service inventory collections.', error);
  process.exit(1);
});
