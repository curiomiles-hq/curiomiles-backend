import { randomUUID } from 'node:crypto';

import { Destination } from '../domain/entities/destination.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { toPersistenceDestination } from '../infrastructure/database/mongoose/mappers/destination.mapper.js';
import { DestinationModel } from '../infrastructure/database/mongoose/models/destination.model.js';
import { CityReferenceModel } from '../infrastructure/database/mongoose/models/reference.models.js';
import { createLogger } from '../infrastructure/logging/logger.js';

interface SeedSample {
  name: string;
  description: string;
  cityNames: string[];
  country: string;
  tags: string[];
}

const SAMPLES: SeedSample[] = [
  {
    name: 'Paris City Break',
    description: 'A long weekend of cafés, museums, and boulevard walks.',
    cityNames: ['Paris'],
    country: 'FR',
    tags: ['city', 'europe', 'romance'],
  },
  {
    name: 'Tokyo Neon Nights',
    description: 'Street food, neon crossings, and late-night neighborhoods.',
    cityNames: ['Tokyo'],
    country: 'JP',
    tags: ['city', 'asia', 'food'],
  },
  {
    name: 'New York City Weekend',
    description: 'Museums, skyline views, and borough-hopping.',
    cityNames: ['New York City', 'New York'],
    country: 'US',
    tags: ['city', 'north-america', 'urban'],
  },
  {
    name: 'Cape Town Coastal Escape',
    description: 'Table Mountain mornings and Atlantic-coast afternoons.',
    cityNames: ['Cape Town'],
    country: 'ZA',
    tags: ['coast', 'africa', 'nature'],
  },
  {
    name: 'Sydney Harbour Days',
    description: 'Harbour ferries, coastal walks, and beach time.',
    cityNames: ['Sydney'],
    country: 'AU',
    tags: ['coast', 'oceania', 'beach'],
  },
  {
    name: 'Dubai Desert & Skyline',
    description: 'Desert excursions paired with a futuristic skyline.',
    cityNames: ['Dubai'],
    country: 'AE',
    tags: ['city', 'middle-east', 'desert'],
  },
];

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when configuration comes from the process environment.
  }

  const env = loadEnv();
  const logger = createLogger(env);

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  await DestinationModel.init();

  let created = 0;
  let skipped = 0;

  try {
    for (const sample of SAMPLES) {
      const city = await CityReferenceModel.findOne({
        country: sample.country,
        name: { $in: sample.cityNames },
      }).exec();

      if (!city) {
        skipped += 1;
        logger.warn(
          { sample: sample.name, country: sample.country, cities: sample.cityNames },
          'Skipping sample destination: reference city not found.',
        );
        continue;
      }

      const destination = Destination.create({
        id: randomUUID(),
        name: sample.name,
        description: sample.description,
        cityId: city._id,
        countryId: city.country,
        regionId: city.region,
        subregionId: city.subregion,
        lat: city.lat,
        lng: city.lng,
        tags: sample.tags,
        status: 'published',
      });

      const result = await DestinationModel.updateOne(
        { slug: destination.slug },
        { $setOnInsert: toPersistenceDestination(destination) },
        { upsert: true },
      ).exec();

      if (result.upsertedCount > 0) {
        created += 1;
        logger.info({ slug: destination.slug, city: city.name }, 'Seeded destination.');
      } else {
        skipped += 1;
        logger.info({ slug: destination.slug }, 'Destination already exists; skipped.');
      }
    }

    logger.info({ created, skipped }, 'Destination seed complete.');
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed destinations.', error);
  process.exit(1);
});
