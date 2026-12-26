import { Transport, type TransportInput } from '../domain/entities/transport.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseTransportRepository } from '../infrastructure/database/mongoose/repositories/mongoose-transport.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureSupplyOption, seedSupplyOptions } from './supply-option-seed.js';

interface LegacyTransportInput {
  name: string;
  kind: string;
  drivenBy: string;
  capacity: number;
  description: string;
  photoUrl: string;
}

const SAMPLE_TRANSPORTS: Array<{ id: string; input: LegacyTransportInput }> = [
  {
    id: 'transport-himalayan-tempo-traveller',
    input: {
      name: 'Himalayan Tempo Traveller',
      kind: 'Group Vehicle',
      drivenBy: 'Driver',
      capacity: 12,
      description:
        'Push-back seating, roof carrier for luggage, and an experienced hill driver for multi-day itineraries.',
      photoUrl:
        'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
    },
  },
  {
    id: 'transport-force-urbania',
    input: {
      name: 'Force Urbania',
      kind: 'Group Vehicle',
      drivenBy: 'Driver',
      capacity: 17,
      description:
        'Premium 17-seater minibus with reclining seats, AC, and ample luggage space for large groups.',
      photoUrl:
        'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=800&q=80',
    },
  },
  {
    id: 'transport-innova-crysta',
    input: {
      name: 'Toyota Innova Crysta',
      kind: 'Car',
      drivenBy: 'Driver',
      capacity: 6,
      description:
        'Comfortable 6-seater SUV for families and small groups on long mountain drives.',
      photoUrl:
        'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
    },
  },
  {
    id: 'transport-mahindra-thar',
    input: {
      name: 'Mahindra Thar 4x4',
      kind: 'Car',
      drivenBy: 'Driver',
      capacity: 4,
      description:
        'Rugged 4x4 for rough terrain, river crossings, and high-altitude off-road routes.',
      photoUrl:
        'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
    },
  },
  {
    id: 'transport-royal-enfield-classic',
    input: {
      name: 'Royal Enfield Classic 350',
      kind: 'Bike',
      drivenBy: 'Self',
      capacity: 2,
      description: 'Self-drive classic motorcycle suited to scenic highway and valley rides.',
      photoUrl:
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
    },
  },
  {
    id: 'transport-honda-activa',
    input: {
      name: 'Honda Activa 6G',
      kind: 'Bike',
      drivenBy: 'Self',
      capacity: 2,
      description: 'Easy-to-ride automatic scooter for city transfers and short local excursions.',
      photoUrl:
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
    },
  },
];

async function seed(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }

  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });

  const transportRepository = new MongooseTransportRepository();
  const optionRepository = new MongooseSupplyOptionRepository();
  const idGenerator = new CryptoIdGenerator();
  const options = await seedSupplyOptions(optionRepository, idGenerator);

  for (const sample of SAMPLE_TRANSPORTS) {
    const input: TransportInput = {
      name: sample.input.name,
      kindId: (
        await ensureSupplyOption(
          optionRepository,
          idGenerator,
          options,
          'transport_kind',
          sample.input.kind,
        )
      ).id,
      drivenById: (
        await ensureSupplyOption(
          optionRepository,
          idGenerator,
          options,
          'transport_driven_by',
          sample.input.drivenBy,
        )
      ).id,
      capacity: sample.input.capacity,
      description: sample.input.description,
      photoUrl: sample.input.photoUrl,
    };
    await transportRepository.save(Transport.create(input, sample.id));
  }

  process.stdout.write(
    `Seeded ${SAMPLE_TRANSPORTS.length} transports into ${env.MONGODB_DB_NAME}.\n`,
  );
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed transports.', error);
  process.exit(1);
});
