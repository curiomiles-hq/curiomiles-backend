import type { TransportDTO } from '../../dtos/transport.dto.js';
import { toTransportDTO } from '../../mappers/transport.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { resolveTransportOptions } from '../../services/supply-option-validator.js';
import { Transport, type TransportInput } from '../../../domain/entities/transport.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { TransportRepository } from '../../../domain/repositories/transport.repository.js';

export class CreateTransportUseCase {
  constructor(
    private readonly transports: TransportRepository,
    private readonly options: SupplyOptionRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: TransportInput): Promise<TransportDTO> {
    const transport = Transport.create(input, this.ids.generate());
    const optionsById = await resolveTransportOptions(this.options, transport.toProps());
    const saved = await this.transports.save(transport);
    return toTransportDTO(saved, optionsById);
  }
}
