import {
  Stay,
  type StayInput,
  type StayPhoto,
  type StayStatus,
} from '../domain/entities/stay.entity.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import {
  ensureSupplyOption,
  seedSupplyOptions,
  SUPPLY_OPTION_SEEDS,
} from './supply-option-seed.js';

const IMG = {
  resort:
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
  hotel:
    'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80',
  hotelLobby:
    'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=800&q=80',
  room: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=80',
  roomTwo:
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
  roomThree:
    'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
  pool: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=800&q=80',
  villa:
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
  cabin:
    'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=800&q=80',
  camp: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=800&q=80',
  tent: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=800&q=80',
  dining:
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=800&q=80',
  mountains:
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
  lake: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=800&q=80',
} as const;

interface LegacyStayInput {
  name: string;
  destination: string;
  location: string;
  type: string;
  hotelCategory: string;
  starRating: number;
  roomOptions: string[];
  mapPinUrl: string;
  amenities: string[];
  photos: StayPhoto[];
  status: StayStatus;
  vendorPocName: string;
  vendorPocCountryCode: string;
  vendorPocNumber: string;
}

const SAMPLE_STAYS: Array<{ id: string; input: LegacyStayInput }> = [
  {
    id: 'stay-kasauli-pines',
    input: {
      name: 'The Kasauli Pines',
      destination: 'Himachal',
      location: 'Kasauli',
      type: 'Hotel',
      hotelCategory: 'Premium',
      starRating: 4,
      roomOptions: ['Single Sharing', 'Double Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Kasauli%2C+Himachal+Pradesh',
      amenities: [
        'Wifi',
        'Breakfast',
        'Parking',
        'Restaurant',
        'Room Heater',
        'Hot Water',
        'PickUp/Drop',
      ],
      photos: [
        { url: IMG.hotel, tag: 'Exterior', alt: 'The Kasauli Pines exterior' },
        { url: IMG.room, tag: 'Room', alt: 'Deluxe room at The Kasauli Pines' },
        { url: IMG.mountains, tag: 'View', alt: 'Mountain view from The Kasauli Pines' },
      ],
      status: 'Active',
      vendorPocName: 'Rohit Thakur',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816044210',
    },
  },
  {
    id: 'stay-cedar-valley-homestay',
    input: {
      name: 'Cedar Valley Homestay',
      destination: 'Himachal',
      location: 'Manali',
      type: 'Homestay',
      hotelCategory: 'Standard',
      starRating: 3,
      roomOptions: ['Double Sharing', 'Triple Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Manali%2C+Himachal+Pradesh',
      amenities: ['Wifi', 'Breakfast', 'Parking', 'Room Heater', 'Hot Water', 'Bonfire'],
      photos: [
        { url: IMG.cabin, tag: 'Exterior', alt: 'Cedar Valley Homestay exterior' },
        { url: IMG.roomTwo, tag: 'Room', alt: 'Bedroom at Cedar Valley Homestay' },
        { url: IMG.mountains, tag: 'View', alt: 'Valley view from Cedar Valley Homestay' },
      ],
      status: 'Active',
      vendorPocName: 'Meera Sharma',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816522187',
    },
  },
  {
    id: 'stay-manali-backpacker-hostel',
    input: {
      name: 'Manali Backpacker Hostel',
      destination: 'Himachal',
      location: 'Old Manali',
      type: 'Hostel',
      hotelCategory: 'Budget',
      starRating: 2,
      roomOptions: [
        'Single Sharing',
        'Double Sharing',
        'Triple Sharing',
        '4 Bed Dorm',
        '6 Bed Dorm',
      ],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Old+Manali%2C+Himachal+Pradesh',
      amenities: ['Wifi', 'Breakfast', 'Parking', 'Hot Water', 'Bonfire', 'Common Kitchen'],
      photos: [
        { url: IMG.roomThree, tag: 'Room', alt: 'Dorm room at Manali Backpacker Hostel' },
        { url: IMG.hotel, tag: 'Exterior', alt: 'Manali Backpacker Hostel exterior' },
        {
          url: IMG.hotelLobby,
          tag: 'Reception',
          alt: 'Reception at Manali Backpacker Hostel',
        },
      ],
      status: 'Active',
      vendorPocName: 'Aman Rana',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '7018233490',
    },
  },
  {
    id: 'stay-spiti-eco-camp',
    input: {
      name: 'Spiti Eco Camp',
      destination: 'Spiti',
      location: 'Langza',
      type: 'Camp',
      hotelCategory: 'Budget',
      starRating: 2,
      roomOptions: ['Triple Sharing'],
      mapPinUrl:
        'https://www.google.com/maps/search/?api=1&query=Langza%2C+Spiti%2C+Himachal+Pradesh',
      amenities: ['Breakfast', 'Parking', 'Room Heater', 'Hot Water', 'Bonfire'],
      photos: [
        { url: IMG.camp, tag: 'Exterior', alt: 'Spiti Eco Camp tents' },
        { url: IMG.tent, tag: 'Room', alt: 'Tent interior at Spiti Eco Camp' },
        { url: IMG.mountains, tag: 'View', alt: 'Spiti valley view from the camp' },
      ],
      status: 'Active',
      vendorPocName: 'Tenzin Norbu',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9418055231',
    },
  },
  {
    id: 'stay-kaza-grand-hotel',
    input: {
      name: 'Kaza Grand Hotel',
      destination: 'Spiti',
      location: 'Kaza',
      type: 'Hotel',
      hotelCategory: 'Standard',
      starRating: 3,
      roomOptions: ['Single Sharing', 'Double Sharing'],
      mapPinUrl:
        'https://www.google.com/maps/search/?api=1&query=Kaza%2C+Spiti%2C+Himachal+Pradesh',
      amenities: ['Wifi', 'Lift', 'Parking', 'Restaurant', 'Room Heater', 'Hot Water'],
      photos: [
        { url: IMG.hotel, tag: 'Exterior', alt: 'Kaza Grand Hotel exterior' },
        { url: IMG.room, tag: 'Room', alt: 'Room at Kaza Grand Hotel' },
        { url: IMG.dining, tag: 'Dining', alt: 'Dining area at Kaza Grand Hotel' },
      ],
      status: 'Inactive',
      vendorPocName: 'Sonam Angdu',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9418211876',
    },
  },
  {
    id: 'stay-spiti-stone-house',
    input: {
      name: 'Spiti Stone House',
      destination: 'Spiti',
      location: 'Komic',
      type: 'Homestay',
      hotelCategory: 'Budget',
      starRating: 3,
      roomOptions: ['Double Sharing', 'Triple Sharing'],
      mapPinUrl:
        'https://www.google.com/maps/search/?api=1&query=Komic%2C+Spiti%2C+Himachal+Pradesh',
      amenities: ['Wifi', 'Breakfast', 'Parking', 'Room Heater', 'Hot Water'],
      photos: [
        { url: IMG.cabin, tag: 'Exterior', alt: 'Spiti Stone House exterior' },
        { url: IMG.roomTwo, tag: 'Room', alt: 'Room at Spiti Stone House' },
        { url: IMG.mountains, tag: 'View', alt: 'Village view from Spiti Stone House' },
      ],
      status: 'Active',
      vendorPocName: 'Dolma Tsering',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9459277104',
    },
  },
  {
    id: 'stay-leh-heritage-villa',
    input: {
      name: 'Leh Heritage Villa',
      destination: 'Ladakh',
      location: 'Leh',
      type: 'Villa',
      hotelCategory: 'Premium',
      starRating: 5,
      roomOptions: ['Single Sharing', 'Double Sharing', 'Triple Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Leh%2C+Ladakh',
      amenities: [
        'Wifi',
        'Breakfast',
        'Lift',
        'Spa',
        'Parking',
        'Restaurant',
        'Room Heater',
        'Hot Water',
        'PickUp/Drop',
      ],
      photos: [
        { url: IMG.villa, tag: 'Exterior', alt: 'Leh Heritage Villa exterior' },
        { url: IMG.room, tag: 'Room', alt: 'Heritage room at Leh Heritage Villa' },
        { url: IMG.hotelLobby, tag: 'Reception', alt: 'Reception at Leh Heritage Villa' },
        { url: IMG.mountains, tag: 'View', alt: 'Ladakh mountain view' },
      ],
      status: 'Active',
      vendorPocName: 'Stanzin Dorjay',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9622940018',
    },
  },
  {
    id: 'stay-pangong-lake-view-resort',
    input: {
      name: 'Pangong Lake View Resort',
      destination: 'Ladakh',
      location: 'Spangmik, Pangong',
      type: 'Resort',
      hotelCategory: 'Standard',
      starRating: 4,
      roomOptions: ['Double Sharing', 'Triple Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Pangong+Tso%2C+Ladakh',
      amenities: [
        'Wifi',
        'Breakfast',
        'Parking',
        'Restaurant',
        'Hot Water',
        'PickUp/Drop',
        'Oxygen Cylinder',
      ],
      photos: [
        { url: IMG.lake, tag: 'View', alt: 'Pangong Lake view from the resort' },
        { url: IMG.resort, tag: 'Exterior', alt: 'Pangong Lake View Resort exterior' },
        { url: IMG.roomThree, tag: 'Room', alt: 'Room at Pangong Lake View Resort' },
      ],
      status: 'Active',
      vendorPocName: 'Tsering Wangchuk',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9419062275',
    },
  },
  {
    id: 'stay-nubra-valley-camp',
    input: {
      name: 'Nubra Valley Camp',
      destination: 'Ladakh',
      location: 'Hunder, Nubra Valley',
      type: 'Camp',
      hotelCategory: 'Budget',
      starRating: 1,
      roomOptions: ['Triple Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Nubra+Valley%2C+Ladakh',
      amenities: ['Breakfast', 'Parking', 'Room Heater', 'Hot Water', 'PickUp/Drop', 'Bonfire'],
      photos: [
        { url: IMG.tent, tag: 'Exterior', alt: 'Nubra Valley Camp tent' },
        { url: IMG.roomThree, tag: 'Room', alt: 'Tent interior at Nubra Valley Camp' },
        { url: IMG.mountains, tag: 'View', alt: 'Nubra Valley view' },
      ],
      status: 'Inactive',
      vendorPocName: 'Phuntsog Angmo',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9596481032',
    },
  },
  {
    id: 'stay-rishikesh-riverside-hostel',
    input: {
      name: 'Rishikesh Riverside Hostel',
      destination: 'Uttarakhand',
      location: 'Tapovan, Rishikesh',
      type: 'Hostel',
      hotelCategory: 'Budget',
      starRating: 2,
      roomOptions: [
        'Single Sharing',
        'Double Sharing',
        'Triple Sharing',
        '4 Bed Dorm',
        '6 Bed Dorm',
        '8 Bed Dorm',
        '10 Bed Dorm',
        '12 Bed Dorm',
      ],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Rishikesh%2C+Uttarakhand',
      amenities: [
        'Wifi',
        'Breakfast',
        'Lift',
        'Pool',
        'Gym',
        'Parking',
        'Restaurant',
        'Hot Water',
        'Yoga Deck',
        'River View Deck',
      ],
      photos: [
        { url: IMG.resort, tag: 'Exterior', alt: 'Rishikesh Riverside Hostel exterior' },
        { url: IMG.roomTwo, tag: 'Room', alt: 'Room at Rishikesh Riverside Hostel' },
        { url: IMG.dining, tag: 'Dining', alt: 'Cafe at Rishikesh Riverside Hostel' },
      ],
      status: 'Active',
      vendorPocName: 'Karan Bisht',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '7895921044',
    },
  },
  {
    id: 'stay-mussoorie-cloud-nine-resort',
    input: {
      name: 'Mussoorie Cloud Nine Resort',
      destination: 'Uttarakhand',
      location: 'Mall Road, Mussoorie',
      type: 'Resort',
      hotelCategory: 'Premium',
      starRating: 5,
      roomOptions: ['Single Sharing', 'Double Sharing', 'Triple Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Mussoorie%2C+Uttarakhand',
      amenities: [
        'Wifi',
        'Breakfast',
        'Lift',
        'Pool',
        'Gym',
        'Spa',
        'Parking',
        'Restaurant',
        'Room Heater',
        'Hot Water',
        'PickUp/Drop',
      ],
      photos: [
        { url: IMG.resort, tag: 'Exterior', alt: 'Mussoorie Cloud Nine Resort exterior' },
        { url: IMG.room, tag: 'Room', alt: 'Room at Mussoorie Cloud Nine Resort' },
        { url: IMG.pool, tag: 'Pool', alt: 'Pool at Mussoorie Cloud Nine Resort' },
        { url: IMG.mountains, tag: 'View', alt: 'Mountain view from the resort' },
      ],
      status: 'Active',
      vendorPocName: 'Nisha Negi',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9837566421',
    },
  },
  {
    id: 'stay-auli-ski-chalet',
    input: {
      name: 'Auli Ski Chalet',
      destination: 'Uttarakhand',
      location: 'Auli',
      type: 'Villa',
      hotelCategory: 'Premium',
      starRating: 4,
      roomOptions: ['Single Sharing', 'Double Sharing'],
      mapPinUrl: 'https://www.google.com/maps/search/?api=1&query=Auli%2C+Uttarakhand',
      amenities: [
        'Wifi',
        'Breakfast',
        'Parking',
        'Room Heater',
        'Hot Water',
        'Ski Storage',
        'Fireplace',
      ],
      photos: [
        { url: IMG.cabin, tag: 'Exterior', alt: 'Auli Ski Chalet exterior' },
        { url: IMG.roomThree, tag: 'Room', alt: 'Room at Auli Ski Chalet' },
        { url: IMG.mountains, tag: 'View', alt: 'Auli ski slopes view' },
      ],
      status: 'Active',
      vendorPocName: 'Deepak Rawat',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9412017863',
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

  const stayRepository = new MongooseStayRepository();
  const optionRepository = new MongooseSupplyOptionRepository();
  const idGenerator = new CryptoIdGenerator();
  const options = await seedSupplyOptions(optionRepository, idGenerator);

  for (const sample of SAMPLE_STAYS) {
    const { type, hotelCategory, roomOptions, amenities, ...rest } = sample.input;
    const input: StayInput = {
      ...rest,
      typeId: (await ensureSupplyOption(optionRepository, idGenerator, options, 'stay_type', type))
        .id,
      hotelCategoryId: (
        await ensureSupplyOption(
          optionRepository,
          idGenerator,
          options,
          'hotel_category',
          hotelCategory,
        )
      ).id,
      roomOptionIds: await Promise.all(
        roomOptions.map(
          async (name) =>
            (await ensureSupplyOption(optionRepository, idGenerator, options, 'room_option', name))
              .id,
        ),
      ),
      amenityIds: await Promise.all(
        amenities.map(
          async (name) =>
            (await ensureSupplyOption(optionRepository, idGenerator, options, 'amenity', name)).id,
        ),
      ),
    };
    await stayRepository.save(Stay.create(input, sample.id));
  }

  process.stdout.write(
    `Seeded ${Object.keys(SUPPLY_OPTION_SEEDS).length} option groups and ${SAMPLE_STAYS.length} stays into ${env.MONGODB_DB_NAME}.\n`,
  );
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed stays.', error);
  process.exit(1);
});
