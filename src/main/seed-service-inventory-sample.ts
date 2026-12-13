import {
  ServiceInventory,
  type CreateServiceInventoryInput,
  type ServiceDestination,
} from '../domain/entities/service-inventory.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { toPersistenceServiceInventory } from '../infrastructure/database/mongoose/mappers/service-inventory.mapper.js';
import { ServiceInventoryModel } from '../infrastructure/database/mongoose/models/service-inventory.models.js';
import {
  CityReferenceModel,
  CountryReferenceModel,
  RegionReferenceModel,
} from '../infrastructure/database/mongoose/models/reference.models.js';
import { createLogger } from '../infrastructure/logging/logger.js';

const SAMPLE_SERVICES: Array<
  Omit<CreateServiceInventoryInput, 'id' | 'destination' | 'now'> & {
    id: string;
    cityId: string;
  }
> = [
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000001',
    cityId: 'city_a8e141193a4df5a8',
    type: 'stay',
    name: 'Ocean Pearl Maldives Resort',
    supplierName: 'Ocean Pearl Hospitality',
    description: 'Overwater villas with house reef access and airport speedboat transfer.',
    basePrice: 52000,
    currency: 'INR',
    rateUnit: 'per_night',
    status: 'active',
    stayDetails: {
      propertyType: 'resort',
      starRating: 5,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      amenities: ['House reef', 'Speedboat transfer', 'Spa'],
      meals: ['breakfast', 'dinner'],
      images: [
        'https://picsum.photos/seed/ocean-pearl-1/1200/800',
        'https://picsum.photos/seed/ocean-pearl-2/1200/800',
      ],
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000002',
    cityId: 'city_a7b72d9f41418faa',
    type: 'stay',
    name: 'Paris Riverside Boutique Hotel',
    supplierName: 'Riverside Collection',
    description: 'Boutique stay in central Paris with breakfast and metro access.',
    basePrice: 21000,
    currency: 'INR',
    rateUnit: 'per_night',
    status: 'active',
    stayDetails: {
      propertyType: 'hotel',
      starRating: 4,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      amenities: ['Wi-Fi', 'Concierge'],
      meals: ['breakfast'],
      images: [
        'https://picsum.photos/seed/paris-riverside-1/1200/800',
        'https://picsum.photos/seed/paris-riverside-2/1200/800',
      ],
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000003',
    cityId: 'city_1da825314b21ab56',
    type: 'transport',
    name: 'Dubai Airport Private Transfer',
    supplierName: 'Desert Route Mobility',
    description: 'Private sedan transfer from Dubai International Airport to city hotels.',
    basePrice: 4200,
    currency: 'INR',
    rateUnit: 'per_transfer',
    status: 'active',
    transportDetails: {
      mode: 'airport_transfer',
      origin: 'Dubai International Airport',
      destinationPoint: 'Dubai city hotels',
      durationHours: 1,
      capacity: 3,
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000004',
    cityId: 'city_df13b50683649029',
    type: 'transport',
    name: 'Geneva Rail Station Transfer',
    supplierName: 'Alpine Rail Connect',
    description: 'Meet-and-greet rail transfer to Geneva lakeside hotels.',
    basePrice: 3200,
    currency: 'INR',
    rateUnit: 'per_transfer',
    status: 'active',
    transportDetails: {
      mode: 'rail',
      origin: 'Geneve Cornavin',
      destinationPoint: 'Geneva lakeside hotels',
      durationHours: 0.5,
      capacity: 6,
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000005',
    cityId: 'city_a8e141193a4df5a8',
    type: 'vehicle',
    name: 'Maldives Private Island Van',
    supplierName: 'Ocean Pearl Hospitality',
    description: 'Air-conditioned van for island transfers and local excursions.',
    basePrice: 6500,
    currency: 'INR',
    rateUnit: 'per_day',
    status: 'active',
    vehicleDetails: {
      vehicleType: 'van',
      model: 'Toyota HiAce',
      registrationNumber: 'MV-2027-014',
      seatCapacity: 8,
      driverIncluded: true,
      airConditioned: true,
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000006',
    cityId: 'city_bfda1ed7e3ec8768',
    type: 'vehicle',
    name: 'Jaipur Heritage Coach',
    supplierName: 'Pink City Fleet',
    description: '24-seat air-conditioned coach for heritage city groups.',
    basePrice: 18500,
    currency: 'INR',
    rateUnit: 'per_day',
    status: 'inactive',
    vehicleDetails: {
      vehicleType: 'coach',
      model: 'Volvo 9400',
      registrationNumber: 'RJ-14-2027-88',
      seatCapacity: 24,
      driverIncluded: true,
      airConditioned: true,
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000007',
    cityId: 'city_98a8a6bd3507dacd',
    type: 'activity',
    name: 'Ubud Rice Terrace Cycling',
    supplierName: 'Bali Slow Trails',
    description: 'Guided cycling through rice terraces, villages, and a local lunch stop.',
    basePrice: 3800,
    currency: 'INR',
    rateUnit: 'per_person',
    status: 'active',
    activityDetails: {
      category: 'adventure',
      durationHours: 4,
      difficulty: 'moderate',
      minParticipants: 2,
      maxParticipants: 12,
      inclusions: ['Bicycle', 'Guide', 'Lunch', 'Helmet'],
    },
  },
  {
    id: '0f6f0c2a-3d5f-4f1a-9b5e-100000000008',
    cityId: 'city_bfda1ed7e3ec8768',
    type: 'activity',
    name: 'Amber Fort Guided Experience',
    supplierName: 'Pink City Experiences',
    description: 'Guided Amber Fort visit with priority entry and storytelling.',
    basePrice: 2600,
    currency: 'INR',
    rateUnit: 'per_person',
    status: 'active',
    activityDetails: {
      category: 'culture',
      durationHours: 3,
      difficulty: 'easy',
      minParticipants: 1,
      maxParticipants: 20,
      inclusions: ['Guide', 'Entry ticket'],
    },
  },
];

async function resolveDestination(cityId: string): Promise<ServiceDestination | null> {
  const city = await CityReferenceModel.findById(cityId).exec();
  if (!city) {
    return null;
  }
  const [country, region] = await Promise.all([
    CountryReferenceModel.findById(city.country).exec(),
    RegionReferenceModel.findById(city.region).exec(),
  ]);
  return {
    cityId: city._id,
    name: city.name,
    countryId: city.country,
    countryName: country?.name ?? city.country,
    regionId: city.region,
    regionName: region?.name ?? city.region,
  };
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when configuration comes from the process environment.
  }

  const env = loadEnv();
  const logger = createLogger(env);
  const now = new Date();

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  await ServiceInventoryModel.init();

  try {
    let created = 0;
    let skipped = 0;

    for (const sample of SAMPLE_SERVICES) {
      const { cityId, ...input } = sample;
      const service = ServiceInventory.create({
        ...input,
        destination: await resolveDestination(cityId),
        now,
      });
      const result = await ServiceInventoryModel.updateOne(
        { _id: service.id },
        { $setOnInsert: toPersistenceServiceInventory(service) },
        { upsert: true },
      ).exec();

      if (result.upsertedCount > 0) {
        created += 1;
      } else {
        skipped += 1;
      }
    }

    logger.info({ created, skipped }, 'Service inventory sample seed complete.');
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed service inventory sample data.', error);
  process.exit(1);
});
