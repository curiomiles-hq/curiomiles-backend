import { Activity, type ActivityInput } from '../domain/entities/activity.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseActivityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureSupplyOption, seedSupplyOptions } from './supply-option-seed.js';

const IMG = {
  walk: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
  paraglide:
    'https://images.unsplash.com/photo-1521673461164-de300ebcfb17?auto=format&fit=crop&w=800&q=80',
  cafe: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80',
  village:
    'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
  lake: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=800&q=80',
  lakeSunrise:
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
  camel:
    'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=800&q=80',
  rafting:
    'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&w=800&q=80',
  ski: 'https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=800&q=80',
  yoga: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80',
  monastery:
    'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=800&q=80',
  safari:
    'https://images.unsplash.com/photo-1549366021-9f761d450615?auto=format&fit=crop&w=800&q=80',
} as const;

interface LegacyActivityInput {
  name: string;
  destination: string;
  category: string;
  startLocation: string;
  endLocation: string;
  durationMinutes: number;
  description: string;
  photos: string[];
}

const SAMPLE_ACTIVITIES: Array<{ id: string; input: LegacyActivityInput }> = [
  {
    id: 'activity-kasauli-heritage-walk',
    input: {
      name: 'Kasauli Heritage Walk',
      destination: 'Himachal',
      category: 'Sightseeing',
      startLocation: 'Mall Road, Kasauli',
      endLocation: 'Gilbert Trail, Kasauli',
      durationMinutes: 240,
      description:
        'A guided walk through colonial-era churches, pine lanes, and viewpoint cafes along the ridge.',
      photos: [IMG.walk],
    },
  },
  {
    id: 'activity-solang-paragliding',
    input: {
      name: 'Solang Valley Paragliding',
      destination: 'Himachal',
      category: 'Adventure',
      startLocation: 'Solang Valley Take-off Point',
      endLocation: 'Solang Valley Landing Zone',
      durationMinutes: 240,
      description:
        'Tandem paragliding flight over the Solang valley with certified pilots and all safety gear.',
      photos: [IMG.paraglide],
    },
  },
  {
    id: 'activity-old-manali-cafe-hop',
    input: {
      name: 'Old Manali Cafe Hop',
      destination: 'Himachal',
      category: 'Food',
      startLocation: 'Old Manali Bridge',
      endLocation: 'Manali Market',
      durationMinutes: 240,
      description:
        'Taste local Himachali plates, wood-fired pizzas, and river-side brews across Old Manali favourites.',
      photos: [IMG.cafe],
    },
  },
  {
    id: 'activity-triund-trek',
    input: {
      name: 'Triund Ridge Trek',
      destination: 'Himachal',
      category: 'Trek',
      startLocation: 'Dharamkot Trailhead',
      endLocation: 'Triund Top',
      durationMinutes: 480,
      description:
        'A full-day guided trek through oak and rhododendron forests to the Triund ridge with Dhauladhar views.',
      photos: [IMG.walk],
    },
  },
  {
    id: 'activity-spiti-village-circuit',
    input: {
      name: 'Spiti Village Circuit',
      destination: 'Spiti',
      category: 'Culture',
      startLocation: 'Kaza',
      endLocation: 'Langza',
      durationMinutes: 480,
      description:
        'Visit Key Monastery, Kibber, and Langza fossil village with a local guide and home-cooked lunch.',
      photos: [IMG.monastery],
    },
  },
  {
    id: 'activity-chandratal-day-trip',
    input: {
      name: 'Chandratal Lake Day Trip',
      destination: 'Spiti',
      category: 'Excursion',
      startLocation: 'Kaza',
      endLocation: 'Chandratal Lake',
      durationMinutes: 480,
      description:
        'Scenic drive over Kunzum Pass to the crescent-shaped Chandratal Lake with photo stops and a packed lunch.',
      photos: [IMG.lake],
    },
  },
  {
    id: 'activity-pangong-sunrise',
    input: {
      name: 'Pangong Lake Sunrise',
      destination: 'Ladakh',
      category: 'Sightseeing',
      startLocation: 'Leh',
      endLocation: 'Pangong Tso',
      durationMinutes: 480,
      description:
        'Early departure from Leh across Chang La to catch sunrise over Pangong Tso with lakeside tea.',
      photos: [IMG.lakeSunrise],
    },
  },
  {
    id: 'activity-nubra-camel-safari',
    input: {
      name: 'Nubra Camel Safari',
      destination: 'Ladakh',
      category: 'Experience',
      startLocation: 'Hunder',
      endLocation: 'Hunder Sand Dunes',
      durationMinutes: 240,
      description:
        'Ride a double-humped Bactrian camel across the Hunder dunes with local caretakers.',
      photos: [IMG.camel],
    },
  },
  {
    id: 'activity-rishikesh-river-rafting',
    input: {
      name: 'Rishikesh River Rafting',
      destination: 'Uttarakhand',
      category: 'Adventure',
      startLocation: 'Shivpuri Rafting Point',
      endLocation: 'Rishikesh Beach',
      durationMinutes: 240,
      description:
        'White-water rafting through grade II and III rapids on the Ganga with safety kayak support.',
      photos: [IMG.rafting],
    },
  },
  {
    id: 'activity-auli-ski-lesson',
    input: {
      name: 'Auli Ski Lesson',
      destination: 'Uttarakhand',
      category: 'Adventure',
      startLocation: 'Auli Ski Slope',
      endLocation: 'Auli Ski Slope',
      durationMinutes: 480,
      description:
        'Full-day beginner ski lesson with certified instructors, equipment rental, and slope access.',
      photos: [IMG.ski],
    },
  },
  {
    id: 'activity-rishikesh-yoga-sound-healing',
    input: {
      name: 'Yoga & Sound Healing',
      destination: 'Uttarakhand',
      category: 'Wellness',
      startLocation: 'Tapovan, Rishikesh',
      endLocation: 'Tapovan, Rishikesh',
      durationMinutes: 240,
      description:
        'Morning riverside yoga session followed by a guided Himalayan bowl sound-healing circle.',
      photos: [IMG.yoga],
    },
  },
  {
    id: 'activity-mussoorie-evening-market-walk',
    input: {
      name: 'Mussoorie Evening Market Walk',
      destination: 'Uttarakhand',
      category: 'Nightlife',
      startLocation: 'Library Chowk, Mussoorie',
      endLocation: 'Kulri Bazaar, Mussoorie',
      durationMinutes: 240,
      description:
        'An evening stroll through brightly lit bazaars, street food stalls, and live music spots.',
      photos: [IMG.cafe],
    },
  },
  {
    id: 'activity-corbett-jungle-safari',
    input: {
      name: 'Corbett Jungle Safari',
      destination: 'Uttarakhand',
      category: 'Wildlife',
      startLocation: 'Ramnagar Safari Gate',
      endLocation: 'Corbett Tiger Reserve Buffer Zone',
      durationMinutes: 480,
      description:
        'Guided jeep safari through Corbett buffer forests in search of tigers, elephants, and birdlife.',
      photos: [IMG.safari],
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

  const activityRepository = new MongooseActivityRepository();
  const optionRepository = new MongooseSupplyOptionRepository();
  const idGenerator = new CryptoIdGenerator();
  const options = await seedSupplyOptions(optionRepository, idGenerator);

  for (const sample of SAMPLE_ACTIVITIES) {
    const input: ActivityInput = {
      name: sample.input.name,
      destination: sample.input.destination,
      categoryId: (
        await ensureSupplyOption(
          optionRepository,
          idGenerator,
          options,
          'activity_category',
          sample.input.category,
        )
      ).id,
      startLocation: sample.input.startLocation,
      endLocation: sample.input.endLocation,
      durationMinutes: sample.input.durationMinutes,
      description: sample.input.description,
      photos: sample.input.photos,
    };
    await activityRepository.save(Activity.create(input, sample.id));
  }

  process.stdout.write(
    `Seeded ${SAMPLE_ACTIVITIES.length} activities into ${env.MONGODB_DB_NAME}.\n`,
  );
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed activities.', error);
  process.exit(1);
});
