import type { AccessStatus } from '../entities/access-validation.js';
import type { InternalGroup } from '../entities/internal-group.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListInternalGroupsOptions extends PageRequest {
  search?: string;
  status?: AccessStatus;
}

export interface InternalGroupRepository {
  save(group: InternalGroup): Promise<void>;
  update(group: InternalGroup): Promise<void>;
  findById(id: string): Promise<InternalGroup | null>;
  findByCode(code: string): Promise<InternalGroup | null>;
  findByIds(ids: string[]): Promise<InternalGroup[]>;
  list(options: ListInternalGroupsOptions): Promise<PageResult<InternalGroup>>;
}
