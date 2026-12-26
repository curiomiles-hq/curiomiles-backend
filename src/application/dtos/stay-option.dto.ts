export interface StayOptionDTO {
  id: string;
  name: string;
}

export interface StayOptionsDTO {
  types: StayOptionDTO[];
  hotelCategories: StayOptionDTO[];
  roomOptions: StayOptionDTO[];
  amenities: StayOptionDTO[];
}
