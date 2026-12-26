import type { StayOptionsDTO, SupplyOptionRefDTO } from '../../dtos/supply-option.dto.js';
import { toSupplyOptionRefDTO } from '../../mappers/supply-option.mapper.js';
import type { SupplyOptionCategory } from '../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class ListStayOptionsUseCase {
  constructor(private readonly options: SupplyOptionRepository) {}

  async execute(): Promise<StayOptionsDTO> {
    const all = await this.options.listAll();
    const pick = (category: SupplyOptionCategory): SupplyOptionRefDTO[] =>
      all.filter((option) => option.category === category).map(toSupplyOptionRefDTO);

    return {
      types: pick('stay_type'),
      hotelCategories: pick('hotel_category'),
      roomOptions: pick('room_option'),
      amenities: pick('amenity'),
    };
  }
}
