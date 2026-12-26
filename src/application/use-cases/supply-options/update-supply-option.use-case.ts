import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { SupplyOptionDTO } from '../../dtos/supply-option.dto.js';
import { toSupplyOptionDTO } from '../../mappers/supply-option.mapper.js';
import { SupplyOption } from '../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class UpdateSupplyOptionUseCase {
  constructor(private readonly options: SupplyOptionRepository) {}

  async execute(id: string, name: string): Promise<SupplyOptionDTO> {
    const existing = await this.options.findById(id);
    if (!existing) {
      throw new NotFoundError('Option not found.', 'SUPPLY_OPTION_NOT_FOUND');
    }

    const renamed = SupplyOption.rename(existing.toProps(), name);
    const duplicate = await this.options.findByName(renamed.category, renamed.name);
    if (duplicate && duplicate.id !== id) {
      throw new ConflictError(
        'An option with this name already exists in this category.',
        'SUPPLY_OPTION_NAME_TAKEN',
      );
    }

    const saved = await this.options.save(renamed);
    return toSupplyOptionDTO(saved);
  }
}
