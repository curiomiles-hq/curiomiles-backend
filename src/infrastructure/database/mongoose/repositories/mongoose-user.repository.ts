import type { QueryFilter } from 'mongoose';
import type { User } from '../../../../domain/entities/user.entity.js';
import type {
  UserListPage,
  UserListQuery,
  UserRepository,
} from '../../../../domain/repositories/user.repository.js';
import { UserModel } from '../models/user.model.js';
import { toUserEntity, type UserRecord } from '../mappers/user.mapper.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseUserRepository implements UserRepository {
  async list(query: UserListQuery): Promise<UserListPage> {
    const filter: QueryFilter<UserRecord> = {};

    if (query.q) {
      const terms = query.q
        .trim()
        .split(/\s+/)
        .filter((term) => term.length > 0);
      if (terms.length > 0) {
        filter.$and = terms.map((term) => {
          const pattern = { $regex: escapeRegex(term), $options: 'i' };
          return {
            $or: [{ firstName: pattern }, { lastName: pattern }, { email: pattern }],
          };
        });
      }
    }
    if (query.departmentId) {
      filter.departmentId = query.departmentId;
    }
    if (query.designationId) {
      filter.designationId = query.designationId;
    }

    const skip = (query.page - 1) * query.limit;

    const [docs, total] = await Promise.all([
      UserModel.find(filter)
        .sort({ firstName: 1, lastName: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<UserRecord[]>(),
      UserModel.countDocuments(filter),
    ]);

    return {
      items: docs.map(toUserEntity),
      total,
    };
  }

  async findById(id: string): Promise<User | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await UserModel.findById(objectId).lean<UserRecord | null>();
    return doc ? toUserEntity(doc) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const doc = await UserModel.findOne({
      email: email.trim().toLowerCase(),
    }).lean<UserRecord | null>();
    return doc ? toUserEntity(doc) : null;
  }

  async save(user: User): Promise<User> {
    const { id, ...fields } = user.toProps();
    if (!id) {
      const created = await UserModel.create(fields);
      return toUserEntity(created.toObject() as unknown as UserRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid user id: ${id}`);
    }
    const updated = await UserModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<UserRecord | null>();
    if (!updated) {
      throw new Error(`User not found while saving: ${id}`);
    }
    return toUserEntity(updated);
  }
}
