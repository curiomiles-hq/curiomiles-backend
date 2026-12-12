import { ConflictError } from '../../../../application/errors/application.error.js';
import type {
  FindUsersOptions,
  UserRepository,
} from '../../../../domain/repositories/user.repository.js';
import type { User } from '../../../../domain/entities/user.entity.js';
import { toDomainUser, toPersistenceUser } from '../mappers/user.mapper.js';
import { UserModel } from '../models/user.model.js';

const MONGO_DUPLICATE_KEY_CODE = 11_000;

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === MONGO_DUPLICATE_KEY_CODE
  );
}

export class MongooseUserRepository implements UserRepository {
  async save(user: User): Promise<void> {
    try {
      await UserModel.create(toPersistenceUser(user));
    } catch (error) {
      // Handles the race where two requests pass the findByEmail check.
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'A user with this email already exists.',
          'USER_EMAIL_ALREADY_EXISTS',
        );
      }

      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const document = await UserModel.findById(id).exec();
    return document ? toDomainUser(document) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const document = await UserModel.findOne({ email: email.trim().toLowerCase() }).exec();
    return document ? toDomainUser(document) : null;
  }

  async findAll({ limit, offset }: FindUsersOptions): Promise<User[]> {
    const documents = await UserModel.find()
      .sort({ createdAt: -1, _id: 1 })
      .skip(offset)
      .limit(limit)
      .exec();

    return documents.map(toDomainUser);
  }

  async count(): Promise<number> {
    return UserModel.countDocuments().exec();
  }
}
