import mongoose from 'mongoose';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { MongooseDepartmentRepository } from '../infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ensureDepartment, ensureDesignation, seedAccessMasters } from './access-seed.js';

interface LegacyUserDocument {
  _id: unknown;
  id?: string;
  department?: unknown;
  designation?: unknown;
}

async function migrate(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }

  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });

  const idGenerator = new CryptoIdGenerator();
  const departmentRepository = new MongooseDepartmentRepository();
  const designationRepository = new MongooseDesignationRepository();
  const { departments, designations } = await seedAccessMasters(
    departmentRepository,
    designationRepository,
    idGenerator,
  );

  const collection = mongoose.connection.collection<LegacyUserDocument>('users');
  const legacyDocs = await collection
    .find({
      $or: [{ department: { $exists: true } }, { designation: { $exists: true } }],
    })
    .toArray();

  let migrated = 0;
  for (const doc of legacyDocs) {
    const departmentName = typeof doc.department === 'string' ? doc.department.trim() : '';
    const designationName = typeof doc.designation === 'string' ? doc.designation.trim() : '';
    if (!departmentName || !designationName) {
      process.stderr.write(
        `Skipping user ${doc.id ?? String(doc._id)}: missing legacy department/designation.\n`,
      );
      continue;
    }

    const department = await ensureDepartment(
      departmentRepository,
      idGenerator,
      departments,
      departmentName,
    );
    const designation = await ensureDesignation(
      designationRepository,
      idGenerator,
      designations,
      designationName,
    );

    await collection.updateOne(
      { _id: doc._id },
      {
        $set: { departmentId: department.id, designationId: designation.id },
        $unset: { department: '', designation: '' },
      },
    );
    migrated += 1;
  }

  process.stdout.write(`Migrated ${migrated} users in ${env.MONGODB_DB_NAME}.\n`);
  await disconnectFromDatabase();
}

migrate().catch((error: unknown) => {
  console.error('Failed to migrate users.', error);
  process.exit(1);
});
