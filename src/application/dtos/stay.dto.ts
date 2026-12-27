import type { PhotoTag, StayStatus } from '../../domain/entities/stay.entity.js';

export interface SupplyOptionRefDTO {
  id: string;
  name: string;
}

export interface StayPhotoDTO {
  url: string;
  tag: PhotoTag;
  alt?: string;
}

export interface StayDTO {
  id: string;
  name: string;
  destinationId: string | null;
  destination: string;
  locationId: string | null;
  location: string;
  type: SupplyOptionRefDTO;
  hotelCategory: SupplyOptionRefDTO;
  starRating: number;
  roomOptions: SupplyOptionRefDTO[];
  mapPinUrl: string;
  amenities: SupplyOptionRefDTO[];
  photos: StayPhotoDTO[];
  status: StayStatus;
  vendorPocName: string;
  vendorPocCountryCode: string;
  vendorPocNumber: string;
}

export interface StayListFacetsDTO {
  destinations: string[];
  locations: string[];
}

export interface StayListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  facets: StayListFacetsDTO;
}
