import type {
  ActivityCategory,
  ServiceInventory,
  ServiceInventoryStatus,
  ServiceInventoryType,
  StayPropertyType,
  VehicleType,
} from '../entities/service-inventory.entity.js';
import type { PageRequest, PageResult } from './pagination.js';

export type ServiceInventoryMediaFilter = 'with_media' | 'without_media';

export interface ServiceInventoryDestinationOption {
  cityId: string;
  name: string;
  countryName: string;
}

export interface ListServiceInventoryOptions extends PageRequest {
  search?: string;
  type?: ServiceInventoryType;
  status?: ServiceInventoryStatus;
  destinationId?: string;
  propertyType?: StayPropertyType;
  vehicleType?: VehicleType;
  activityCategory?: ActivityCategory;
  media?: ServiceInventoryMediaFilter;
}

export interface ServiceInventoryRepository {
  save(service: ServiceInventory): Promise<void>;
  update(service: ServiceInventory): Promise<void>;
  findById(id: string): Promise<ServiceInventory | null>;
  list(options: ListServiceInventoryOptions): Promise<PageResult<ServiceInventory>>;
  listDestinations(): Promise<ServiceInventoryDestinationOption[]>;
}
