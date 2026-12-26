import mongoose from 'mongoose';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureSupplyOption, seedSupplyOptions } from './supply-option-seed.js';

interface LegacyStayDocument {
  _id: unknown;
  id?: string;
  type?: unknown;
  hotelCategory?: unknown;
  roomOptions?: unknown;
  amenities?: unknown;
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

  const collection = mongoose.connection.collection<LegacyStayDocument>('supply_stays');
  const legacyDocs = await collection
    .find({
      $or: [
        { type: { $exists: true } },
        { hotelCategory: { $exists: true } },
        { roomOptions: { $exists: true } },
        { amenities: { $exists: true } },
      ],
    })
    .toArray();

  let migrated = 0;
  for (const doc of legacyDocs) {
    const typeName = typeof doc.type === 'string' ? doc.type.trim() : '';
    const categoryName = typeof doc.hotelCategory === 'string' ? doc.hotelCategory.trim() : '';
    if (!typeName || !categoryName) {
      process.stderr.write(
        `Skipping stay ${doc.id ?? String(doc._id)}: missing legacy type/category.\n`,
      );
      continue;
    }

    const typeId = (
      await ensureSupplyOption(optionRepository, idGenerator, options, 'stay_type', typeName)
    ).id;
    const hotelCategoryId = (
      await ensureSupplyOption(
        optionRepository,
        idGenerator,
        options,
        'hotel_category',
        categoryName,
      )
    ).id;

    const roomNames = Array.isArray(doc.roomOptions)
      ? doc.roomOptions.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        )
      : [];
    const amenityNames = Array.isArray(doc.amenities)
      ? doc.amenities.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        )
      : [];

    const roomOptionIds = Array.from(
      new Set(
        await Promise.all(
          roomNames.map(
            async (name) =>
              (
                await ensureSupplyOption(
                  optionRepository,
                  idGenerator,
                  options,
                  'room_option',
                  name,
                )
              ).id,
          ),
        ),
      ),
    );
    const amenityIds = Array.from(
      new Set(
        await Promise.all(
          amenityNames.map(
            async (name) =>
              (await ensureSupplyOption(optionRepository, idGenerator, options, 'amenity', name))
                .id,
          ),
        ),
      ),
    );

    await collection.updateOne(
      { _id: doc._id },
      {
        $set: { typeId, hotelCategoryId, roomOptionIds, amenityIds },
        $unset: { type: '', hotelCategory: '', roomOptions: '', amenities: '' },
      },
    );
    migrated += 1;
  }

  process.stdout.write(`Migrated ${migrated} stay(s) to option ids in ${env.MONGODB_DB_NAME}.\n`);
  await disconnectFromDatabase();
}

migrate().catch((error: unknown) => {
  console.error('Failed to migrate stays.', error);
  process.exit(1);
});
