import type { PhotoTag, StayStatus } from '../../domain/entities/stay.entity.js';

export interface StayOptionRefDTO {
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
  destination: string;
  location: string;
  type: StayOptionRefDTO;
  hotelCategory: StayOptionRefDTO;
  starRating: number;
  roomOptions: StayOptionRefDTO[];
  mapPinUrl: string;
  amenities: StayOptionRefDTO[];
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
