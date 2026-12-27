import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';

export class DeleteDesignationUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(id: string): Promise<{ id: string }> {
    const existing = await this.designations.findById(id);
    if (!existing) {
      throw new NotFoundError('Designation not found.', 'DESIGNATION_NOT_FOUND');
    }
    if (await this.designations.isInUse(id)) {
      throw new ConflictError(
        'This designation is in use by users or permission rules and cannot be deleted.',
        'DESIGNATION_IN_USE',
      );
    }
    await this.designations.remove(id);
    return { id };
  }
}
