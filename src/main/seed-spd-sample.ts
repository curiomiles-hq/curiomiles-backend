import { randomUUID } from 'node:crypto';
import type { UpdateQuery } from 'mongoose';

import { InternalUser } from '../domain/entities/internal-user.entity.js';
import type {
  FreshLeadStatus,
  LeadBooking,
  LeadBookingKind,
} from '../domain/entities/fresh-lead.entity.js';
import { loadEnv } from '../infrastructure/config/env.js';
import { ScryptPasswordHasher } from '../infrastructure/crypto/scrypt-password-hasher.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { toPersistenceInternalUser } from '../infrastructure/database/mongoose/mappers/access.mapper.js';
import {
  CrmFreshLeadModel,
  type FreshLeadDocument,
} from '../infrastructure/database/mongoose/models/crm.models.js';
import { InternalUserModel } from '../infrastructure/database/mongoose/models/access.models.js';
import { seedDefaultInternalRoles } from '../infrastructure/database/seed/internal-access.seeder.js';
import { createLogger } from '../infrastructure/logging/logger.js';

type OwnerKey = 'admin' | 'priya' | 'arjun';

interface DemoOwner {
  id: string;
  name: string;
  email: string;
}

interface DemoBookingPlan {
  id: string;
  kind: LeadBookingKind;
  title: string;
  destination: string;
  amount: number;
  travellers?: number;
  startDate?: string;
  endDate?: string;
  serviceType?: string;
  serviceDate?: string;
}

interface DemoLeadPlan {
  email: string;
  owner: OwnerKey;
  status: FreshLeadStatus;
  bookings: DemoBookingPlan[];
}

const DEMO_SALESPEOPLE = [
  {
    key: 'priya' as const,
    name: 'Priya Sharma',
    email: 'priya.sharma@curiomiles.com',
  },
  {
    key: 'arjun' as const,
    name: 'Arjun Rao',
    email: 'arjun.rao@curiomiles.com',
  },
];

const LEAD_PLANS: DemoLeadPlan[] = [
  {
    email: 'aarav.mehta@example.com',
    owner: 'priya',
    status: 'won',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000001',
        kind: 'trip',
        title: 'Maldives Honeymoon Escape',
        destination: 'Maldives',
        amount: 450_000,
        travellers: 2,
        startDate: '2027-02-12',
        endDate: '2027-02-18',
      },
      {
        id: 'b1d10000-0000-4000-8000-000000000002',
        kind: 'service',
        title: 'Maldives Airport Transfer',
        destination: 'Maldives',
        amount: 24_000,
        serviceType: 'transfer',
        serviceDate: '2027-02-12',
      },
    ],
  },
  {
    email: 'sophia.williams@example.com',
    owner: 'arjun',
    status: 'follow_up',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000003',
        kind: 'trip',
        title: 'Bali Jungle & Beach Retreat',
        destination: 'Bali',
        amount: 275_000,
        travellers: 2,
        startDate: '2027-03-04',
        endDate: '2027-03-10',
      },
      {
        id: 'b1d10000-0000-4000-8000-000000000004',
        kind: 'service',
        title: 'Bali Villa Upgrade',
        destination: 'Bali',
        amount: 65_000,
        serviceType: 'hotel',
        serviceDate: '2027-03-04',
      },
    ],
  },
  {
    email: 'rohan.kapoor@example.com',
    owner: 'admin',
    status: 'won',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000005',
        kind: 'trip',
        title: 'Swiss Alps Family Journey',
        destination: 'Switzerland',
        amount: 620_000,
        travellers: 4,
        startDate: '2027-05-16',
        endDate: '2027-05-24',
      },
    ],
  },
  {
    email: 'emma.johnson@example.com',
    owner: 'priya',
    status: 'won',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000006',
        kind: 'trip',
        title: 'Japan Cherry Blossom Tour',
        destination: 'Japan',
        amount: 380_000,
        travellers: 2,
        startDate: '2027-04-01',
        endDate: '2027-04-09',
      },
    ],
  },
  {
    email: 'kabir.shah@example.com',
    owner: 'arjun',
    status: 'follow_up',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000007',
        kind: 'trip',
        title: 'Dubai Long Weekend',
        destination: 'Dubai',
        amount: 185_000,
        travellers: 2,
        startDate: '2027-01-22',
        endDate: '2027-01-25',
      },
    ],
  },
  {
    email: 'ananya.rao@example.com',
    owner: 'admin',
    status: 'follow_up',
    bookings: [],
  },
  {
    email: 'liam.brown@example.com',
    owner: 'priya',
    status: 'won',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000008',
        kind: 'trip',
        title: 'Italy by Rail',
        destination: 'Italy',
        amount: 340_000,
        travellers: 2,
        startDate: '2027-06-08',
        endDate: '2027-06-16',
      },
    ],
  },
  {
    email: 'neha.verma@example.com',
    owner: 'admin',
    status: 'follow_up',
    bookings: [
      {
        id: 'b1d10000-0000-4000-8000-000000000009',
        kind: 'trip',
        title: 'Andaman Island Escape',
        destination: 'Andaman Islands',
        amount: 160_000,
        travellers: 2,
        startDate: '2027-02-20',
        endDate: '2027-02-25',
      },
    ],
  },
  {
    email: 'lucas.martin@example.com',
    owner: 'arjun',
    status: 'lost',
    bookings: [],
  },
  {
    email: 'ishita.singh@example.com',
    owner: 'priya',
    status: 'follow_up',
    bookings: [],
  },
];

async function ensureDemoUser(
  input: { name: string; email: string },
  managerRoleId: string,
  passwordHasher: ScryptPasswordHasher,
  now: Date,
): Promise<DemoOwner> {
  const email = input.email.trim().toLowerCase();
  const existing = await InternalUserModel.findOne({ email }).exec();
  if (existing) {
    await InternalUserModel.updateOne(
      { _id: existing._id },
      {
        $set: { status: 'active', updatedAt: now },
        $addToSet: { roleIds: managerRoleId },
      },
    ).exec();

    return { id: existing._id, name: existing.name, email: existing.email };
  }

  const passwordHash = await passwordHasher.hash(randomUUID());
  const user = InternalUser.create({
    id: randomUUID(),
    name: input.name,
    email,
    passwordHash,
    roleIds: [managerRoleId],
    status: 'active',
    now,
  });

  await InternalUserModel.create(toPersistenceInternalUser(user));

  return { id: user.id, name: user.name, email: user.email };
}

function buildBooking(plan: DemoBookingPlan, owner: DemoOwner, createdAt: Date): LeadBooking {
  return {
    id: plan.id,
    kind: plan.kind,
    tripId: null,
    tripTitle: null,
    tripCode: null,
    title: plan.title,
    destination: plan.destination,
    travellers: plan.travellers ?? null,
    startDate: plan.startDate ?? null,
    endDate: plan.endDate ?? null,
    serviceType: plan.serviceType ?? null,
    serviceDate: plan.serviceDate ?? null,
    amount: plan.amount,
    notes: 'SPD demo booking',
    primaryTraveller: null,
    pricing: null,
    discountPerPerson: null,
    addOns: [],
    deductibles: [],
    createdBy: {
      userId: owner.id,
      name: owner.name,
    },
    createdAt: createdAt.toISOString(),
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
  await Promise.all([CrmFreshLeadModel.init(), InternalUserModel.init()]);

  try {
    const { roles, superAdminRoleId } = await seedDefaultInternalRoles();
    const managerRole = roles.find((role) => role.code === 'MANAGER');
    if (!managerRole) {
      throw new Error('MANAGER role was not seeded.');
    }

    const adminEmail = (process.env.INTERNAL_ADMIN_EMAIL || 'pratiyush@curiomiles.com')
      .trim()
      .toLowerCase();
    const admin =
      (await InternalUserModel.findOne({ email: adminEmail }).exec()) ??
      (await InternalUserModel.findOne({ roleIds: superAdminRoleId }).exec());
    if (!admin) {
      throw new Error(
        'Bootstrap admin not found. Run "npm run seed:internal-admin" before the SPD sample seed.',
      );
    }

    const passwordHasher = new ScryptPasswordHasher();
    const demoUsers = new Map<OwnerKey, DemoOwner>([
      ['admin', { id: admin._id, name: admin.name, email: admin.email }],
    ]);
    for (const person of DEMO_SALESPEOPLE) {
      demoUsers.set(person.key, await ensureDemoUser(person, managerRole._id, passwordHasher, now));
    }

    let leadsUpdated = 0;
    let bookingsAdded = 0;
    let bookingsSkipped = 0;
    const missingLeads: string[] = [];

    for (const [planIndex, plan] of LEAD_PLANS.entries()) {
      const lead = await CrmFreshLeadModel.findOne({
        'leadInfo.email': plan.email,
      }).exec();
      if (!lead) {
        missingLeads.push(plan.email);
        continue;
      }

      const owner = demoUsers.get(plan.owner);
      if (!owner) {
        throw new Error(`Demo owner "${plan.owner}" was not resolved.`);
      }

      const existingBookingIds = new Set(lead.bookings.map((booking) => booking.id));
      const missingBookings = plan.bookings
        .filter((booking) => !existingBookingIds.has(booking.id))
        .map((booking, bookingIndex) =>
          buildBooking(
            booking,
            owner,
            new Date(now.getTime() - (planIndex * 3 + bookingIndex + 1) * 86_400_000),
          ),
        );

      const update: UpdateQuery<FreshLeadDocument> = {
        $set: {
          assignedTo: {
            userId: owner.id,
            name: owner.name,
            email: owner.email,
          },
          status: plan.status,
          updatedAt: now,
        },
      };
      if (missingBookings.length > 0) {
        update.$push = { bookings: { $each: missingBookings } };
      }

      await CrmFreshLeadModel.updateOne({ _id: lead._id }, update).exec();
      leadsUpdated += 1;
      bookingsAdded += missingBookings.length;
      bookingsSkipped += plan.bookings.length - missingBookings.length;
    }

    logger.info(
      {
        leadsUpdated,
        bookingsAdded,
        bookingsSkipped,
        missingLeads,
        demoUsers: [...demoUsers.values()].map((owner) => ({
          name: owner.name,
          email: owner.email,
        })),
      },
      'SPD demo data seed complete.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed SPD demo data.', error);
  process.exit(1);
});
