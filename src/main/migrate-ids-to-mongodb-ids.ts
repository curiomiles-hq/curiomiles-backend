import mongoose, { type Types } from 'mongoose';
import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';

interface LegacyDocument {
  _id: Types.ObjectId;
  id?: unknown;
}

interface LegacyOptionDocument extends LegacyDocument {
  id?: string;
  category?: string;
  name?: string;
}

interface LegacyDepartmentDocument extends LegacyDocument {
  id?: string;
  name?: string;
}

interface LegacyStayDocument extends LegacyDocument {
  typeId?: string;
  hotelCategoryId?: string;
  roomOptionIds?: string[];
  amenityIds?: string[];
}

interface LegacyTransportDocument extends LegacyDocument {
  kindId?: string;
  drivenById?: string;
}

interface LegacyActivityDocument extends LegacyDocument {
  categoryId?: string;
}

interface LegacyUserDocument extends LegacyDocument {
  departmentId?: string;
  designationId?: string;
  department?: string;
  designation?: string;
}

interface LegacyPermissionRuleDocument extends LegacyDocument {
  targetType?: string;
  targetId?: string;
}

function mapList(values: string[] | undefined, map: Map<string, string>): string[] {
  return (values ?? []).map((value) => map.get(value) ?? value);
}

async function dropLegacyIdIndex(collectionName: string): Promise<void> {
  try {
    await mongoose.connection.collection(collectionName).dropIndex('id_1');
  } catch {
    // Collection or legacy index does not exist.
  }
}

async function migrate(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }

  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  const db = mongoose.connection;

  for (const name of [
    'supply_options',
    'departments',
    'designations',
    'supply_stays',
    'supply_transports',
    'supply_activities',
    'users',
    'permission_rules',
  ]) {
    await dropLegacyIdIndex(name);
  }

  const optionMap = new Map<string, string>();
  const optionCollection = db.collection<LegacyOptionDocument>('supply_options');
  for (const doc of await optionCollection.find({ id: { $exists: true } }).toArray()) {
    if (typeof doc.id === 'string' && doc.id.length > 0) {
      optionMap.set(doc.id, doc._id.toString());
    }
  }
  await optionCollection.updateMany({ id: { $exists: true } }, { $unset: { id: '' } });

  const departmentMap = new Map<string, string>();
  const departmentNameMap = new Map<string, string>();
  const departmentCollection = db.collection<LegacyDepartmentDocument>('departments');
  for (const doc of await departmentCollection.find().toArray()) {
    if (typeof doc.id === 'string' && doc.id.length > 0) {
      departmentMap.set(doc.id, doc._id.toString());
    }
    if (typeof doc.name === 'string' && doc.name.trim().length > 0) {
      departmentNameMap.set(doc.name.trim().toLowerCase(), doc._id.toString());
    }
  }
  await departmentCollection.updateMany({ id: { $exists: true } }, { $unset: { id: '' } });

  const designationMap = new Map<string, string>();
  const designationNameMap = new Map<string, string>();
  const designationCollection = db.collection<LegacyDepartmentDocument>('designations');
  for (const doc of await designationCollection.find().toArray()) {
    if (typeof doc.id === 'string' && doc.id.length > 0) {
      designationMap.set(doc.id, doc._id.toString());
    }
    if (typeof doc.name === 'string' && doc.name.trim().length > 0) {
      designationNameMap.set(doc.name.trim().toLowerCase(), doc._id.toString());
    }
  }
  await designationCollection.updateMany({ id: { $exists: true } }, { $unset: { id: '' } });

  let staysMigrated = 0;
  const stayCollection = db.collection<LegacyStayDocument>('supply_stays');
  for (const doc of await stayCollection.find().toArray()) {
    await stayCollection.updateOne(
      { _id: doc._id },
      {
        $set: {
          typeId: doc.typeId ? (optionMap.get(doc.typeId) ?? doc.typeId) : doc.typeId,
          hotelCategoryId: doc.hotelCategoryId
            ? (optionMap.get(doc.hotelCategoryId) ?? doc.hotelCategoryId)
            : doc.hotelCategoryId,
          roomOptionIds: mapList(doc.roomOptionIds, optionMap),
          amenityIds: mapList(doc.amenityIds, optionMap),
        },
        $unset: { id: '' },
      },
    );
    staysMigrated += 1;
  }

  let transportsMigrated = 0;
  const transportCollection = db.collection<LegacyTransportDocument>('supply_transports');
  for (const doc of await transportCollection.find().toArray()) {
    await transportCollection.updateOne(
      { _id: doc._id },
      {
        $set: {
          kindId: doc.kindId ? (optionMap.get(doc.kindId) ?? doc.kindId) : doc.kindId,
          drivenById: doc.drivenById
            ? (optionMap.get(doc.drivenById) ?? doc.drivenById)
            : doc.drivenById,
        },
        $unset: { id: '' },
      },
    );
    transportsMigrated += 1;
  }

  let activitiesMigrated = 0;
  const activityCollection = db.collection<LegacyActivityDocument>('supply_activities');
  for (const doc of await activityCollection.find().toArray()) {
    await activityCollection.updateOne(
      { _id: doc._id },
      {
        $set: {
          categoryId: doc.categoryId
            ? (optionMap.get(doc.categoryId) ?? doc.categoryId)
            : doc.categoryId,
        },
        $unset: { id: '' },
      },
    );
    activitiesMigrated += 1;
  }

  let usersMigrated = 0;
  const userCollection = db.collection<LegacyUserDocument>('users');
  for (const doc of await userCollection.find().toArray()) {
    const legacyDepartmentName =
      typeof doc.department === 'string' ? doc.department.trim().toLowerCase() : '';
    const legacyDesignationName =
      typeof doc.designation === 'string' ? doc.designation.trim().toLowerCase() : '';
    const departmentId = doc.departmentId
      ? (departmentMap.get(doc.departmentId) ??
        departmentNameMap.get(doc.departmentId.trim().toLowerCase()) ??
        doc.departmentId)
      : legacyDepartmentName
        ? departmentNameMap.get(legacyDepartmentName)
        : undefined;
    const designationId = doc.designationId
      ? (designationMap.get(doc.designationId) ??
        designationNameMap.get(doc.designationId.trim().toLowerCase()) ??
        doc.designationId)
      : legacyDesignationName
        ? designationNameMap.get(legacyDesignationName)
        : undefined;

    await userCollection.updateOne(
      { _id: doc._id },
      {
        $set: {
          ...(departmentId ? { departmentId } : {}),
          ...(designationId ? { designationId } : {}),
        },
        $unset: { id: '', department: '', designation: '' },
      },
    );
    usersMigrated += 1;
  }

  let rulesMigrated = 0;
  const ruleCollection = db.collection<LegacyPermissionRuleDocument>('permission_rules');
  for (const doc of await ruleCollection.find().toArray()) {
    const targetMap = doc.targetType === 'designation' ? designationMap : departmentMap;
    const targetId = doc.targetId ? (targetMap.get(doc.targetId) ?? doc.targetId) : doc.targetId;
    await ruleCollection.updateOne(
      { _id: doc._id },
      {
        ...(targetId ? { $set: { targetId } } : {}),
        $unset: { id: '' },
      },
    );
    rulesMigrated += 1;
  }

  process.stdout.write(
    `Migrated to MongoDB _id defaults in ${env.MONGODB_DB_NAME}: ${optionMap.size} options, ${departmentMap.size} departments, ${designationMap.size} designations, ${staysMigrated} stays, ${transportsMigrated} transports, ${activitiesMigrated} activities, ${usersMigrated} users, ${rulesMigrated} rules.\n`,
  );
  await disconnectFromDatabase();
}

migrate().catch((error: unknown) => {
  console.error('Failed to migrate ids to MongoDB ids.', error);
  process.exit(1);
});
