import type { SupplyOptionRefDTO, SupplyOptionsDTO } from '../../dtos/supply-option.dto.js';
import { toSupplyOptionRefDTO } from '../../mappers/supply-option.mapper.js';
import type { SupplyOptionCategory } from '../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class ListSupplyOptionsUseCase {
  constructor(private readonly options: SupplyOptionRepository) {}

  async execute(): Promise<SupplyOptionsDTO> {
    const all = await this.options.listAll();
    const pick = (category: SupplyOptionCategory): SupplyOptionRefDTO[] =>
      all.filter((option) => option.category === category).map(toSupplyOptionRefDTO);

    return {
      stayTypes: pick('stay_type'),
      hotelCategories: pick('hotel_category'),
      roomOptions: pick('room_option'),
      amenities: pick('amenity'),
      transportKinds: pick('transport_kind'),
      transportDrivenBy: pick('transport_driven_by'),
      activityCategories: pick('activity_category'),
    };
  }
}
