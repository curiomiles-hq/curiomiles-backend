import type {
  ActivityDetails,
  ServiceDestination,
  ServiceInventoryStatus,
  ServiceInventoryType,
  StayDetails,
  VehicleDetails,
} from '../../domain/entities/service-inventory.entity.js';

export interface ServiceInventoryDTO {
  id: string;
  type: ServiceInventoryType;
  name: string;
  supplierName: string;
  destination: ServiceDestination | null;
  description: string;
  status: ServiceInventoryStatus;
  stayDetails: StayDetails | null;
  vehicleDetails: VehicleDetails | null;
  activityDetails: ActivityDetails | null;
  createdAt: string;
  updatedAt: string;
}
