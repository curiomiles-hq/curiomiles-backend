import {
  ServiceInventory,
  type ServiceInventoryProps,
} from '../../../../domain/entities/service-inventory.entity.js';
import type { ServiceInventoryDocument } from '../models/service-inventory.models.js';

export function toDomainServiceInventory(document: ServiceInventoryDocument): ServiceInventory {
  const props: ServiceInventoryProps = {
    id: document._id,
    type: document.type,
    name: document.name,
    supplierName: document.supplierName,
    destination: document.destination
      ? {
          cityId: document.destination.cityId,
          name: document.destination.name,
          countryId: document.destination.countryId,
          countryName: document.destination.countryName,
          regionId: document.destination.regionId,
          regionName: document.destination.regionName,
        }
      : null,
    description: document.description,
    status: document.status,
    stayDetails: document.stayDetails
      ? {
          propertyType: document.stayDetails.propertyType,
          starRating: document.stayDetails.starRating,
          checkInTime: document.stayDetails.checkInTime,
          checkOutTime: document.stayDetails.checkOutTime,
          amenities: [...(document.stayDetails.amenities ?? [])],
          meals: [...(document.stayDetails.meals ?? [])],
          images: [...(document.stayDetails.images ?? [])],
        }
      : null,
    vehicleDetails: document.vehicleDetails
      ? {
          vehicleType: document.vehicleDetails.vehicleType,
          model: document.vehicleDetails.model,
          seatCapacity: document.vehicleDetails.seatCapacity,
          driverIncluded: document.vehicleDetails.driverIncluded,
          airConditioned: document.vehicleDetails.airConditioned,
          images: [...(document.vehicleDetails.images ?? [])],
        }
      : null,
    activityDetails: document.activityDetails
      ? {
          category: document.activityDetails.category,
          durationHours: document.activityDetails.durationHours,
          difficulty: document.activityDetails.difficulty,
          minParticipants: document.activityDetails.minParticipants,
          maxParticipants: document.activityDetails.maxParticipants,
          inclusions: [...document.activityDetails.inclusions],
          images: [...(document.activityDetails.images ?? [])],
        }
      : null,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };

  return ServiceInventory.rehydrate(props);
}

export function toPersistenceServiceInventory(service: ServiceInventory): ServiceInventoryDocument {
  const props = service.toProps();
  return {
    _id: props.id,
    type: props.type,
    name: props.name,
    supplierName: props.supplierName,
    destination: props.destination,
    description: props.description,
    status: props.status,
    stayDetails: props.stayDetails,
    vehicleDetails: props.vehicleDetails,
    activityDetails: props.activityDetails,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
