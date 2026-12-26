import type { StayDTO } from '../../dtos/stay.dto.js';
import { toStayDTO } from '../../mappers/stay.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { resolveStayOptions } from '../../services/stay-option-validator.js';
import { Stay, type StayInput } from '../../../domain/entities/stay.entity.js';
import type { StayOptionRepository } from '../../../domain/repositories/stay-option.repository.js';
import type { StayRepository } from '../../../domain/repositories/stay.repository.js';

export class CreateStayUseCase {
  constructor(
    private readonly stays: StayRepository,
    private readonly options: StayOptionRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: StayInput): Promise<StayDTO> {
    const stay = Stay.create(input, this.ids.generate());
    const optionsById = await resolveStayOptions(this.options, stay.toProps());
    const saved = await this.stays.save(stay);
    return toStayDTO(saved, optionsById);
  }
}
