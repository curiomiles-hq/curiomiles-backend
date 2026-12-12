import { ConflictError } from '../../src/application/errors/application.error.js';
import type { User } from '../../src/domain/entities/user.entity.js';
import type {
  FindUsersOptions,
  UserRepository,
} from '../../src/domain/repositories/user.repository.js';

/**
 * In-memory implementation of the persistence port. Use cases are tested
 * against this, proving they do not depend on Mongoose or MongoDB.
 */
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async save(user: User): Promise<void> {
    const duplicate = [...this.users.values()].find(
      (existing) => existing.email === user.email && existing.id !== user.id,
    );

    if (duplicate) {
      throw new ConflictError(
        'A user with this email already exists.',
        'USER_EMAIL_ALREADY_EXISTS',
      );
    }

    this.users.set(user.id, user);
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    return [...this.users.values()].find((user) => user.email === normalized) ?? null;
  }

  async findAll({ limit, offset }: FindUsersOptions): Promise<User[]> {
    return [...this.users.values()].slice(offset, offset + limit);
  }

  async count(): Promise<number> {
    return this.users.size;
  }
}
