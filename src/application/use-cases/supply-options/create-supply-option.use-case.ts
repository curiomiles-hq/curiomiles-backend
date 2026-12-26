import { ConflictError } from '../../errors/application.error.js';
import type { SupplyOptionDTO } from '../../dtos/supply-option.dto.js';
import { toSupplyOptionDTO } from '../../mappers/supply-option.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import {
  SupplyOption,
  type SupplyOptionCategory,
} from '../../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export interface CreateSupplyOptionInput {
  category: SupplyOptionCategory;
  name: string;
}

export class CreateSupplyOptionUseCase {
  constructor(
    private readonly options: SupplyOptionRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: CreateSupplyOptionInput): Promise<SupplyOptionDTO> {
    const option = SupplyOption.create(
      { category: input.category, name: input.name },
      this.ids.generate(),
    );
    const existing = await this.options.findByName(option.category, option.name);
    if (existing) {
      throw new ConflictError(
        'An option with this name already exists in this category.',
        'SUPPLY_OPTION_NAME_TAKEN',
      );
    }

    const saved = await this.options.save(option);
    return toSupplyOptionDTO(saved);
  }
}
