import type { StayDTO } from '../../dtos/stay.dto.js';
import { toStayDTO } from '../../mappers/stay.mapper.js';
import { resolveStayOptions } from '../../services/supply-option-validator.js';
import { Stay, type StayInput } from '../../../domain/entities/stay.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { StayRepository } from '../../../domain/repositories/stay.repository.js';

export class CreateStayUseCase {
  constructor(
    private readonly stays: StayRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(input: StayInput): Promise<StayDTO> {
    const stay = Stay.create(input);
    const optionsById = await resolveStayOptions(this.options, stay.toProps());
    const saved = await this.stays.save(stay);
    return toStayDTO(saved, optionsById);
  }
}
