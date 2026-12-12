import type { DestinationRepository } from '../../../domain/repositories/destination.repository.js';
import { NotFoundError } from '../../errors/application.error.js';

export class DeleteDestinationUseCase {
  constructor(private readonly destinations: DestinationRepository) {}

  async execute(id: string): Promise<void> {
    const deleted = await this.destinations.delete(id);
    if (!deleted) {
      throw new NotFoundError(
        `Destination with id "${id}" was not found.`,
        'DESTINATION_NOT_FOUND',
      );
    }
  }
}
