import { ConflictError } from '../../errors/application.error.js';
import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDesignationDTO } from '../../mappers/access.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { Designation } from '../../../domain/entities/designation.entity.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';

export class CreateDesignationUseCase {
  constructor(
    private readonly designations: DesignationRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(name: string): Promise<NamedRefDTO> {
    const designation = Designation.create({ name }, this.ids.generate());
    const existing = await this.designations.findByName(designation.name);
    if (existing) {
      throw new ConflictError(
        'A designation with this name already exists.',
        'DESIGNATION_NAME_TAKEN',
      );
    }
    const saved = await this.designations.save(designation);
    return toDesignationDTO(saved);
  }
}
