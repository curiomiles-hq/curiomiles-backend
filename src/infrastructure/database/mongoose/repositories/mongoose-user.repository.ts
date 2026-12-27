import type { QueryFilter } from 'mongoose';
import type { User } from '../../../../domain/entities/user.entity.js';
import type {
  UserListPage,
  UserListQuery,
  UserRepository,
} from '../../../../domain/repositories/user.repository.js';
import { UserModel } from '../models/user.model.js';
import { toUserEntity, type UserRecord } from '../mappers/user.mapper.js';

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
    if (query.department) {
      filter.department = query.department;
    }
    if (query.designation) {
      filter.designation = query.designation;
    }

    const skip = (query.page - 1) * query.limit;

    const [docs, total, departments, designations] = await Promise.all([
      UserModel.find(filter)
        .sort({ firstName: 1, lastName: 1, id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<UserRecord[]>(),
      UserModel.countDocuments(filter),
      UserModel.distinct<string>('department'),
      UserModel.distinct<string>('designation'),
    ]);

    return {
      items: docs.map(toUserEntity),
      total,
      facets: {
        departments: departments.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        ),
        designations: designations.filter(
          (value): value is string => typeof value === 'string' && value.trim().length > 0,
        ),
      },
    };
  }

  async findById(id: string): Promise<User | null> {
    const doc = await UserModel.findOne({ id }).lean<UserRecord | null>();
    return doc ? toUserEntity(doc) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const doc = await UserModel.findOne({
      email: email.trim().toLowerCase(),
    }).lean<UserRecord | null>();
    return doc ? toUserEntity(doc) : null;
  }

  async save(user: User): Promise<User> {
    const props = user.toProps();
    await UserModel.updateOne({ id: props.id }, { $set: props }, { upsert: true });
    return user;
  }
}
