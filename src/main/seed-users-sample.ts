import { User, type UserInput } from '../domain/entities/user.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';

const SAMPLE_USERS: Array<{ id: string; input: UserInput }> = [
  {
    id: 'user-aarav-sharma',
    input: {
      firstName: 'Aarav',
      lastName: 'Sharma',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'aarav.sharma@curiomiles.com',
      designation: 'Operations Executive',
      department: 'Operations',
    },
  },
  {
    id: 'user-diya-patel',
    input: {
      firstName: 'Diya',
      lastName: 'Patel',
      phoneCountryCode: '+91',
      phoneNumber: '9816522187',
      email: 'diya.patel@curiomiles.com',
      designation: 'Supply Manager',
      department: 'Supply',
    },
  },
  {
    id: 'user-kabir-singh',
    input: {
      firstName: 'Kabir',
      lastName: 'Singh',
      phoneCountryCode: '+91',
      phoneNumber: '7018233490',
      email: 'kabir.singh@curiomiles.com',
      designation: 'Travel Consultant',
      department: 'Sales',
    },
  },
  {
    id: 'user-ananya-rao',
    input: {
      firstName: 'Ananya',
      lastName: 'Rao',
      phoneCountryCode: '+91',
      phoneNumber: '9418055231',
      email: 'ananya.rao@curiomiles.com',
      designation: 'Finance Executive',
      department: 'Finance',
    },
  },
  {
    id: 'user-isha-verma',
    input: {
      firstName: 'Isha',
      lastName: 'Verma',
      phoneCountryCode: '+91',
      phoneNumber: '9837566421',
      email: 'isha.verma@curiomiles.com',
      designation: 'Product Designer',
      department: 'Technology',
    },
  },
  {
    id: 'user-rohan-mehta',
    input: {
      firstName: 'Rohan',
      lastName: 'Mehta',
      phoneCountryCode: '+91',
      phoneNumber: '7895921044',
      email: 'rohan.mehta@curiomiles.com',
      designation: 'Operations Manager',
      department: 'Operations',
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

  const userRepository = new MongooseUserRepository();
  for (const sample of SAMPLE_USERS) {
    await userRepository.save(User.create(sample.input, sample.id));
  }

  process.stdout.write(`Seeded ${SAMPLE_USERS.length} users into ${env.MONGODB_DB_NAME}.\n`);
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed users.', error);
  process.exit(1);
});
