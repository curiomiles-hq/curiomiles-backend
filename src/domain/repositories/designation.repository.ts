import type { AccessStatus } from '../entities/access-validation.js';
import type { Designation } from '../entities/designation.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListDesignationsOptions extends PageRequest {
  search?: string;
  status?: AccessStatus;
}

export interface DesignationRepository {
  save(designation: Designation): Promise<void>;
  update(designation: Designation): Promise<void>;
  findById(id: string): Promise<Designation | null>;
  findByCode(code: string): Promise<Designation | null>;
  list(options: ListDesignationsOptions): Promise<PageResult<Designation>>;
}
