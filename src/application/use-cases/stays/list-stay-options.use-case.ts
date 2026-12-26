import type { StayOptionDTO, StayOptionsDTO } from '../../dtos/stay-option.dto.js';
import { toStayOptionDTO } from '../../mappers/stay-option.mapper.js';
import type { StayOptionCategory } from '../../../domain/entities/stay-option.entity.js';
import type { StayOptionRepository } from '../../../domain/repositories/stay-option.repository.js';

export class ListStayOptionsUseCase {
  constructor(private readonly options: StayOptionRepository) {}

  async execute(): Promise<StayOptionsDTO> {
    const all = await this.options.listAll();
    const pick = (category: StayOptionCategory): StayOptionDTO[] =>
      all.filter((option) => option.category === category).map(toStayOptionDTO);

    return {
      types: pick('stay_type'),
      hotelCategories: pick('hotel_category'),
      roomOptions: pick('room_option'),
      amenities: pick('amenity'),
    };
  }
}
