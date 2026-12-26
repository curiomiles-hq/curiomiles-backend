import { NotFoundError } from '../../errors/application.error.js';
import type { StayDTO } from '../../dtos/stay.dto.js';
import { toStayDTO } from '../../mappers/stay.mapper.js';
import { resolveStayOptions } from '../../services/supply-option-validator.js';
import { Stay, type StayInput } from '../../../domain/entities/stay.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { StayRepository } from '../../../domain/repositories/stay.repository.js';

export class UpdateStayUseCase {
  constructor(
    private readonly stays: StayRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(id: string, input: StayInput): Promise<StayDTO> {
    const existing = await this.stays.findById(id);
    if (!existing) {
      throw new NotFoundError('Stay not found.', 'STAY_NOT_FOUND');
    }

    const updated = Stay.update(existing.toProps(), input);
    const optionsById = await resolveStayOptions(this.options, updated.toProps());
    const saved = await this.stays.save(updated);
    return toStayDTO(saved, optionsById);
  }
}
