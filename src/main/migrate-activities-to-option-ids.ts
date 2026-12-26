import mongoose from 'mongoose';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureSupplyOption, seedSupplyOptions } from './supply-option-seed.js';

interface LegacyActivityDocument {
  _id: unknown;
  id?: string;
  category?: unknown;
}

async function migrate(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }

  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });

  const optionRepository = new MongooseSupplyOptionRepository();
  const idGenerator = new CryptoIdGenerator();
  const options = await seedSupplyOptions(optionRepository, idGenerator);

  const collection = mongoose.connection.collection<LegacyActivityDocument>('supply_activities');
  const legacyDocs = await collection.find({ category: { $exists: true } }).toArray();

  let migrated = 0;
  for (const doc of legacyDocs) {
    const categoryName = typeof doc.category === 'string' ? doc.category.trim() : '';
    if (!categoryName) {
      process.stderr.write(
        `Skipping activity ${doc.id ?? String(doc._id)}: missing legacy category.\n`,
      );
      continue;
    }

    const categoryId = (
      await ensureSupplyOption(
        optionRepository,
        idGenerator,
        options,
        'activity_category',
        categoryName,
      )
    ).id;

    await collection.updateOne(
      { _id: doc._id },
      { $set: { categoryId }, $unset: { category: '' } },
    );
    migrated += 1;
  }

  process.stdout.write(`Migrated ${migrated} activities in ${env.MONGODB_DB_NAME}.\n`);
  await disconnectFromDatabase();
}

migrate().catch((error: unknown) => {
  console.error('Failed to migrate activities.', error);
  process.exit(1);
});
