import type { User } from '../entities/user.entity.js';

export interface FindUsersOptions {
  limit: number;
  offset: number;
}

/**
 * Persistence port owned by the domain. Infrastructure adapters
 * (currently Mongoose) implement this interface; use cases only ever
 * depend on this abstraction.
 */
export interface UserRepository {
  save(user: User): Promise<void>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(options: FindUsersOptions): Promise<User[]>;
  count(): Promise<number>;
}
