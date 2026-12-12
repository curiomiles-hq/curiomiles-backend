import type { DestinationStatus } from '../../domain/entities/destination.entity.js';

export interface DestinationDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cityId: string | null;
  countryId: string;
  regionId: string;
  subregionId: string | null;
  lat: number;
  lng: number;
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  images: string[];
  tags: string[];
  status: DestinationStatus;
  createdAt: string;
  updatedAt: string;
}
