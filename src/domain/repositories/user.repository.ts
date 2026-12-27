import type { User } from '../entities/user.entity.js';

export interface UserListQuery {
  page: number;
  limit: number;
  q?: string;
  department?: string;
  designation?: string;
}

export interface UserFacets {
  departments: string[];
  designations: string[];
}

export interface UserListPage {
  items: User[];
  total: number;
  facets: UserFacets;
}

export interface UserRepository {
  list(query: UserListQuery): Promise<UserListPage>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<User>;
}
