import type { InternalUserStatus } from '../entities/access-validation.js';
import type { InternalUser } from '../entities/internal-user.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface InternalUserFilters {
  search?: string;
  departmentId?: string;
  designationId?: string;
  roleId?: string;
  groupId?: string;
  status?: InternalUserStatus;
}

export interface InternalUserRepository {
  save(user: InternalUser): Promise<void>;
  update(user: InternalUser): Promise<void>;
  findById(id: string): Promise<InternalUser | null>;
  findByEmail(email: string): Promise<InternalUser | null>;
  list(filters: InternalUserFilters, page: PageRequest): Promise<PageResult<InternalUser>>;
}
