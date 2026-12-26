import { NotFoundError } from '../../errors/application.error.js';
import type { TransportDTO } from '../../dtos/transport.dto.js';
import { toTransportDTO } from '../../mappers/transport.mapper.js';
import { resolveTransportOptions } from '../../services/supply-option-validator.js';
import { Transport, type TransportInput } from '../../../domain/entities/transport.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { TransportRepository } from '../../../domain/repositories/transport.repository.js';

export class UpdateTransportUseCase {
  constructor(
    private readonly transports: TransportRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(id: string, input: TransportInput): Promise<TransportDTO> {
    const existing = await this.transports.findById(id);
    if (!existing) {
      throw new NotFoundError('Transport not found.', 'TRANSPORT_NOT_FOUND');
    }

    const updated = Transport.update(existing.toProps(), input);
    const optionsById = await resolveTransportOptions(this.options, updated.toProps());
    const saved = await this.transports.save(updated);
    return toTransportDTO(saved, optionsById);
  }
}
