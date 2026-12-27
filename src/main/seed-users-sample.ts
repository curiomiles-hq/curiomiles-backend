import { PERMISSION_KEYS, PermissionRule } from '../domain/entities/permission-rule.entity.js';
import { User, type UserInput } from '../domain/entities/user.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseDepartmentRepository } from '../infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongoosePermissionRuleRepository } from '../infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { seedAccessMasters } from './access-seed.js';

interface LegacyUserInput {
  firstName: string;
  lastName: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  designation: string;
  department: string;
}

const SAMPLE_USERS: Array<{ input: LegacyUserInput }> = [
  {
    input: {
      firstName: 'Pratiyush',
      lastName: 'Ray',
      phoneCountryCode: '+91',
      phoneNumber: '9816044210',
      email: 'pratiyush@curiomiles.com',
      designation: 'Founder',
      department: 'Management',
    },
  },
  {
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

  const departmentRepository = new MongooseDepartmentRepository();
  const designationRepository = new MongooseDesignationRepository();
  const permissionRuleRepository = new MongoosePermissionRuleRepository();
  const userRepository = new MongooseUserRepository();
  const { departments, designations } = await seedAccessMasters(
    departmentRepository,
    designationRepository,
  );

  for (const sample of SAMPLE_USERS) {
    const department = departments.get(sample.input.department.trim().toLowerCase());
    const designation = designations.get(sample.input.designation.trim().toLowerCase());
    if (!department || !designation) {
      throw new Error(`Missing seeded access master for ${sample.input.email}`);
    }
    const input: UserInput = {
      firstName: sample.input.firstName,
      lastName: sample.input.lastName,
      phoneCountryCode: sample.input.phoneCountryCode,
      phoneNumber: sample.input.phoneNumber,
      email: sample.input.email,
      designationId: designation.id,
      departmentId: department.id,
    };
    const existing = await userRepository.findByEmail(sample.input.email);
    const user = existing ? User.update(existing.toProps(), input) : User.create(input);
    await userRepository.save(user);
  }

  const founderDesignation = designations.get('founder');
  if (founderDesignation) {
    const existingRule = await permissionRuleRepository.findByTarget(
      'designation',
      founderDesignation.id,
    );
    const rule = existingRule
      ? PermissionRule.update(existingRule.toProps(), [...PERMISSION_KEYS])
      : PermissionRule.create({
          targetType: 'designation',
          targetId: founderDesignation.id,
          permissions: [...PERMISSION_KEYS],
        });
    await permissionRuleRepository.save(rule);
  }

  process.stdout.write(
    `Seeded ${departments.size} departments, ${designations.size} designations, ${SAMPLE_USERS.length} users and founder permissions into ${env.MONGODB_DB_NAME}.\n`,
  );
  await disconnectFromDatabase();
}

seed().catch((error: unknown) => {
  console.error('Failed to seed users.', error);
  process.exit(1);
});
