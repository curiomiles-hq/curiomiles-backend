import {
  FreshLead,
  type CreateFreshLeadInput,
} from '../../../domain/entities/fresh-lead.entity.js';
import type { FreshLeadRepository } from '../../../domain/repositories/fresh-lead.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { FreshLeadDTO } from '../../dtos/crm.dto.js';
import { toFreshLeadDTO } from '../../mappers/crm.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export type CreateFreshLeadUseCaseInput = Omit<CreateFreshLeadInput, 'id' | 'now'>;

export class CreateFreshLeadUseCase {
  constructor(
    private readonly leads: FreshLeadRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateFreshLeadUseCaseInput): Promise<FreshLeadDTO> {
    const lead = FreshLead.create({
      id: this.idGenerator.generate(),
      leadInfo: input.leadInfo,
      leadSource: input.leadSource,
      leadUtmSource: input.leadUtmSource,
    });

    await this.leads.save(lead);

    return toFreshLeadDTO(lead);
  }
}

export interface ListFreshLeadsInput {
  page?: number;
  limit?: number;
}

export class ListFreshLeadsUseCase {
  constructor(private readonly leads: FreshLeadRepository) {}

  async execute(input: ListFreshLeadsInput = {}): Promise<Paginated<FreshLeadDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.leads.list({ page, limit });

    return toPaginated(items.map(toFreshLeadDTO), total, page, limit);
  }
}
