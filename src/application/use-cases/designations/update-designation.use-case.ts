import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDesignationDTO } from '../../mappers/access.mapper.js';
import { Designation } from '../../../domain/entities/designation.entity.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';

export class UpdateDesignationUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(id: string, name: string): Promise<NamedRefDTO> {
    const existing = await this.designations.findById(id);
    if (!existing) {
      throw new NotFoundError('Designation not found.', 'DESIGNATION_NOT_FOUND');
    }

    const renamed = Designation.rename(existing.toProps(), name);
    const duplicate = await this.designations.findByName(renamed.name);
    if (duplicate && duplicate.id !== id) {
      throw new ConflictError(
        'A designation with this name already exists.',
        'DESIGNATION_NAME_TAKEN',
      );
    }

    const saved = await this.designations.save(renamed);
    return toDesignationDTO(saved);
  }
}
