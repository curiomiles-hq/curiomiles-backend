import type { Destination } from '../../domain/entities/destination.entity.js';
import type { DestinationDTO } from '../dtos/destination.dto.js';

export function toDestinationDTO(destination: Destination): DestinationDTO {
  return {
    id: destination.id,
    name: destination.name,
    slug: destination.slug,
    description: destination.description,
    cityId: destination.cityId,
    countryId: destination.countryId,
    regionId: destination.regionId,
    subregionId: destination.subregionId,
    lat: destination.lat,
    lng: destination.lng,
    location: {
      type: 'Point',
      coordinates: [destination.lng, destination.lat],
    },
    images: destination.images,
    tags: destination.tags,
    status: destination.status,
    createdAt: destination.createdAt.toISOString(),
    updatedAt: destination.updatedAt.toISOString(),
  };
}
