import type { StayDTO, StayOptionRefDTO } from '../dtos/stay.dto.js';
import type { Stay } from '../../domain/entities/stay.entity.js';
import type { StayOption } from '../../domain/entities/stay-option.entity.js';

export function toStayDTO(stay: Stay, optionsById: Map<string, StayOption>): StayDTO {
  const props = stay.toProps();
  const toRef = (id: string): StayOptionRefDTO => ({
    id,
    name: optionsById.get(id)?.name ?? 'Unknown',
  });

  return {
    id: props.id,
    name: props.name,
    destination: props.destination,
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
