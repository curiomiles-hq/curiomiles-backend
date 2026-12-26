import type { TransportDTO } from '../../dtos/transport.dto.js';
import { toTransportDTO } from '../../mappers/transport.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { Transport, type TransportInput } from '../../../domain/entities/transport.entity.js';
import type { TransportRepository } from '../../../domain/repositories/transport.repository.js';

export class CreateTransportUseCase {
  constructor(
    private readonly transports: TransportRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: TransportInput): Promise<TransportDTO> {
    const transport = Transport.create(input, this.ids.generate());
    const saved = await this.transports.save(transport);
    return toTransportDTO(saved);
  }
}
