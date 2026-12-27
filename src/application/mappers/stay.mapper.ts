import type { StayDTO, SupplyOptionRefDTO } from '../dtos/stay.dto.js';
import type { Stay } from '../../domain/entities/stay.entity.js';
import type { SupplyOption } from '../../domain/entities/supply-option.entity.js';

export function toStayDTO(stay: Stay, optionsById: Map<string, SupplyOption>): StayDTO {
  const props = stay.toProps();
  const toRef = (id: string): SupplyOptionRefDTO => ({
    id,
    name: optionsById.get(id)?.name ?? 'Unknown',
  });

  return {
    id: props.id,
    name: props.name,
    destinationId: props.destinationId,
    destination: props.destination,
    locationId: props.locationId,
    location: props.location,
    type: toRef(props.typeId),
    hotelCategory: toRef(props.hotelCategoryId),
    starRating: props.starRating,
    roomOptions: props.roomOptionIds.map(toRef),
    mapPinUrl: props.mapPinUrl,
    amenities: props.amenityIds.map(toRef),
    photos: props.photos.map((photo) => ({ ...photo })),
    status: props.status,
    vendorPocName: props.vendorPocName,
    vendorPocCountryCode: props.vendorPocCountryCode,
    vendorPocNumber: props.vendorPocNumber,
  };
}
