import mongoose from 'mongoose';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureSupplyOption, seedSupplyOptions } from './supply-option-seed.js';

interface LegacyTransportDocument {
  _id: unknown;
  id?: string;
  kind?: unknown;
  drivenBy?: unknown;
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

  const collection = mongoose.connection.collection<LegacyTransportDocument>('supply_transports');
  const legacyDocs = await collection
    .find({
      $or: [{ kind: { $exists: true } }, { drivenBy: { $exists: true } }],
    })
    .toArray();

  let migrated = 0;
  for (const doc of legacyDocs) {
    const kindName = typeof doc.kind === 'string' ? doc.kind.trim() : '';
    const drivenByName = typeof doc.drivenBy === 'string' ? doc.drivenBy.trim() : '';
    if (!kindName || !drivenByName) {
      process.stderr.write(
        `Skipping transport ${doc.id ?? String(doc._id)}: missing legacy kind/drivenBy.\n`,
      );
      continue;
    }

    const kindId = (
      await ensureSupplyOption(optionRepository, idGenerator, options, 'transport_kind', kindName)
    ).id;
    const drivenById = (
      await ensureSupplyOption(
        optionRepository,
        idGenerator,
        options,
        'transport_driven_by',
        drivenByName,
      )
    ).id;

    await collection.updateOne(
      { _id: doc._id },
      { $set: { kindId, drivenById }, $unset: { kind: '', drivenBy: '' } },
    );
    migrated += 1;
  }

  process.stdout.write(`Migrated ${migrated} transports in ${env.MONGODB_DB_NAME}.\n`);
  await disconnectFromDatabase();
}

migrate().catch((error: unknown) => {
  console.error('Failed to migrate transports.', error);
  process.exit(1);
});
