import type {
  ServiceInventory,
  ServiceInventoryStatus,
  ServiceInventoryType,
} from '../entities/service-inventory.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export interface ListServiceInventoryOptions extends PageRequest {
  search?: string;
  type?: ServiceInventoryType;
  status?: ServiceInventoryStatus;
}

export interface ServiceInventoryRepository {
  save(service: ServiceInventory): Promise<void>;
  update(service: ServiceInventory): Promise<void>;
  findById(id: string): Promise<ServiceInventory | null>;
  list(options: ListServiceInventoryOptions): Promise<PageResult<ServiceInventory>>;
}
