import { ValidationError } from '../../errors/application.error.js';
import type { StayOptionDTO } from '../../dtos/stay-option.dto.js';
import { toStayOptionDTO } from '../../mappers/stay-option.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { StayOption } from '../../../domain/entities/stay-option.entity.js';
import type { StayOptionRepository } from '../../../domain/repositories/stay-option.repository.js';

export class CreateAmenityUseCase {
  constructor(
    private readonly options: StayOptionRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(name: string): Promise<StayOptionDTO> {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (trimmed.length < 1 || trimmed.length > 60) {
      throw new ValidationError(
        'Amenity name must be between 1 and 60 characters.',
        'STAY_AMENITY_INVALID',
      );
    }

    const existing = await this.options.findByName('amenity', trimmed);
    if (existing) {
      return toStayOptionDTO(existing);
    }

    const option = StayOption.create({ category: 'amenity', name: trimmed }, this.ids.generate());
    const saved = await this.options.save(option);
    return toStayOptionDTO(saved);
  }
}
