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
    basePrice: document.basePrice,
    currency: document.currency,
    rateUnit: document.rateUnit,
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
    transportDetails: document.transportDetails
      ? {
          mode: document.transportDetails.mode,
          origin: document.transportDetails.origin,
          destinationPoint: document.transportDetails.destinationPoint,
          durationHours: document.transportDetails.durationHours,
          capacity: document.transportDetails.capacity,
        }
      : null,
    vehicleDetails: document.vehicleDetails
      ? {
          vehicleType: document.vehicleDetails.vehicleType,
          model: document.vehicleDetails.model,
          registrationNumber: document.vehicleDetails.registrationNumber,
          seatCapacity: document.vehicleDetails.seatCapacity,
          driverIncluded: document.vehicleDetails.driverIncluded,
          airConditioned: document.vehicleDetails.airConditioned,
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
    basePrice: props.basePrice,
    currency: props.currency,
    rateUnit: props.rateUnit,
    status: props.status,
    stayDetails: props.stayDetails,
    transportDetails: props.transportDetails,
    vehicleDetails: props.vehicleDetails,
    activityDetails: props.activityDetails,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
