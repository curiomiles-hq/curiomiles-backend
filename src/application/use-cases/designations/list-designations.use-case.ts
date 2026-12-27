import type { NamedRefDTO } from '../../dtos/access.dto.js';
import { toDesignationDTO } from '../../mappers/access.mapper.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';

export class ListDesignationsUseCase {
  constructor(private readonly designations: DesignationRepository) {}

  async execute(): Promise<NamedRefDTO[]> {
    const designations = await this.designations.list();
    return designations.map(toDesignationDTO);
  }
}
