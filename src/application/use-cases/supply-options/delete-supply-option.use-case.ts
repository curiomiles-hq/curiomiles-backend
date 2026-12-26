import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class DeleteSupplyOptionUseCase {
  constructor(private readonly options: SupplyOptionRepository) {}

  async execute(id: string): Promise<{ id: string }> {
    const existing = await this.options.findById(id);
    if (!existing) {
      throw new NotFoundError('Option not found.', 'SUPPLY_OPTION_NOT_FOUND');
    }

    if (await this.options.isInUse(id)) {
      throw new ConflictError(
        'This option is in use and cannot be deleted.',
        'SUPPLY_OPTION_IN_USE',
      );
    }

    await this.options.remove(id);
    return { id: existing.id };
  }
}
