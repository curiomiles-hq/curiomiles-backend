import type { User } from '../entities/user.entity.js';

export interface UserListQuery {
  page: number;
  limit: number;
  q?: string;
  departmentId?: string;
  designationId?: string;
}

export interface UserListPage {
  items: User[];
  total: number;
}

export interface UserRepository {
  list(query: UserListQuery): Promise<UserListPage>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<User>;
}
