import type { ServiceInventory } from '../../domain/entities/service-inventory.entity.js';
import type { ServiceInventoryDTO } from '../dtos/service-inventory.dto.js';

export function toServiceInventoryDTO(service: ServiceInventory): ServiceInventoryDTO {
  return {
    id: service.id,
    type: service.type,
    name: service.name,
    supplierName: service.supplierName,
    destination: service.destination,
    description: service.description,
    status: service.status,
    stayDetails: service.stayDetails,
    vehicleDetails: service.vehicleDetails,
    activityDetails: service.activityDetails,
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
  };
}
