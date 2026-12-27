import { Stay, type PhotoTag, type StayStatus } from '../../../../domain/entities/stay.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

interface StayPhotoRecord {
  url: string;
  tag: string;
  alt?: string | null;
}

export interface StayRecord {
  _id: MongooseId;
  name: string;
  destinationId?: string | null;
  destination: string;
  locationId?: string | null;
  location?: string;
  typeId?: string;
  hotelCategoryId?: string;
  starRating: number;
  roomOptionIds?: string[];
  mapPinUrl?: string;
  amenityIds?: string[];
  photos?: StayPhotoRecord[];
  status: string;
  vendorPocName: string;
  vendorPocCountryCode?: string;
  vendorPocNumber: string;
}

export function toStayEntity(record: StayRecord): Stay {
  return Stay.restore({
    id: toIdString(record._id),
    name: record.name,
    destinationId: record.destinationId ?? null,
    destination: record.destination,
    locationId: record.locationId ?? null,
    location: record.location ?? '',
    typeId: record.typeId ?? '',
    hotelCategoryId: record.hotelCategoryId ?? '',
    starRating: record.starRating,
    roomOptionIds: record.roomOptionIds ?? [],
    mapPinUrl: record.mapPinUrl ?? '',
    amenityIds: record.amenityIds ?? [],
    photos: (record.photos ?? []).map((photo) => ({
      url: photo.url,
      tag: photo.tag as PhotoTag,
      ...(photo.alt ? { alt: photo.alt } : {}),
    })),
    status: record.status as StayStatus,
    vendorPocName: record.vendorPocName,
    vendorPocCountryCode: record.vendorPocCountryCode ?? '',
    vendorPocNumber: record.vendorPocNumber,
  });
}
