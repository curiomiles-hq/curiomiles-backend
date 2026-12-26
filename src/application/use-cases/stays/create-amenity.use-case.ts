import { ValidationError } from '../../errors/application.error.js';
import type { SupplyOptionRefDTO } from '../../dtos/supply-option.dto.js';
import { toSupplyOptionRefDTO } from '../../mappers/supply-option.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { SupplyOption } from '../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class CreateAmenityUseCase {
  constructor(
    private readonly options: SupplyOptionRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(name: string): Promise<SupplyOptionRefDTO> {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    if (trimmed.length < 1 || trimmed.length > 60) {
      throw new ValidationError(
        'Amenity name must be between 1 and 60 characters.',
        'STAY_AMENITY_INVALID',
      );
    }

    const existing = await this.options.findByName('amenity', trimmed);
    if (existing) {
      return toSupplyOptionRefDTO(existing);
    }

    const option = SupplyOption.create({ category: 'amenity', name: trimmed }, this.ids.generate());
    const saved = await this.options.save(option);
    return toSupplyOptionRefDTO(saved);
  }
}
