import type { DestinationRepository } from '../../../domain/repositories/destination.repository.js';
import type { DestinationDTO } from '../../dtos/destination.dto.js';
import { NotFoundError } from '../../errors/application.error.js';
import { toDestinationDTO } from '../../mappers/destination.mapper.js';

export class GetDestinationUseCase {
  constructor(private readonly destinations: DestinationRepository) {}

  async execute(id: string): Promise<DestinationDTO> {
    const destination = await this.destinations.findById(id);
    if (!destination) {
      throw new NotFoundError(
        `Destination with id "${id}" was not found.`,
        'DESTINATION_NOT_FOUND',
      );
    }

    return toDestinationDTO(destination);
  }
}
