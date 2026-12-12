import type { AccessStatus } from '../entities/access-validation.js';
import type { InternalRole } from '../entities/internal-role.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListInternalRolesOptions extends PageRequest {
  search?: string;
  status?: AccessStatus;
}

export interface InternalRoleRepository {
  save(role: InternalRole): Promise<void>;
  update(role: InternalRole): Promise<void>;
  findById(id: string): Promise<InternalRole | null>;
  findByCode(code: string): Promise<InternalRole | null>;
  findByIds(ids: string[]): Promise<InternalRole[]>;
  list(options: ListInternalRolesOptions): Promise<PageResult<InternalRole>>;
}
