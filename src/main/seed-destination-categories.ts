import { DestinationCategory } from '../domain/entities/destination-category.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseDestinationCategoryRepository } from '../infrastructure/database/mongoose/repositories/mongoose-destination-category.repository.js';

const DEFAULT_CATEGORIES = [
  'City',
  'Town',
  'Village',
  'Natural Feature',
  'Lake',
  'Mountain',
  'Valley',
  'Waterfall',
  'Beach',
  'Trekking Route',
  'National Park',
  'Monument',
  'Temple',
  'Fort',
  'Cultural Site',
  'Adventure Spot',
  'Other',
];

async function seed(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }
  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  const repository = new MongooseDestinationCategoryRepository();
  let created = 0;
  for (let index = 0; index < DEFAULT_CATEGORIES.length; index += 1) {
    const name = DEFAULT_CATEGORIES[index]!;
    const existing = await repository.findByName(name.toLowerCase());
    if (existing) continue;
    await repository.save(DestinationCategory.create({ name, sortOrder: index, description: '' }));
    created += 1;
  }
  process.stdout.write(
    `Destination categories ready in ${env.MONGODB_DB_NAME}: ${created} created, ${DEFAULT_CATEGORIES.length - created} already existed.\n`,
  );
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed destination categories.', error);
  process.exit(1);
});
