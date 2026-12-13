import type {
  ActivityDetails,
  ServiceDestination,
  ServiceInventoryStatus,
  ServiceInventoryType,
  ServiceRateUnit,
  StayDetails,
  TransportDetails,
  VehicleDetails,
} from '../../domain/entities/service-inventory.entity.js';

export interface ServiceInventoryDTO {
  id: string;
  type: ServiceInventoryType;
  name: string;
  supplierName: string;
  destination: ServiceDestination | null;
  description: string;
  basePrice: number | null;
  currency: string;
  rateUnit: ServiceRateUnit;
  status: ServiceInventoryStatus;
  stayDetails: StayDetails | null;
  transportDetails: TransportDetails | null;
  vehicleDetails: VehicleDetails | null;
  activityDetails: ActivityDetails | null;
  createdAt: string;
  updatedAt: string;
}
