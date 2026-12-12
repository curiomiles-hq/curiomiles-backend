import { Destination } from '../../../../domain/entities/destination.entity.js';
import type { DestinationDocument } from '../models/destination.model.js';

export function toDomainDestination(document: DestinationDocument): Destination {
  return Destination.rehydrate({
    id: document._id,
    name: document.name,
    slug: document.slug,
    description: document.description,
    cityId: document.cityId,
    countryId: document.countryId,
    regionId: document.regionId,
    subregionId: document.subregionId,
    lat: document.lat,
    lng: document.lng,
    images: [...document.images],
    tags: [...document.tags],
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceDestination(destination: Destination): DestinationDocument {
  return {
    _id: destination.id,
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
    createdAt: destination.createdAt,
    updatedAt: destination.updatedAt,
  };
}
