import {
  Opportunity,
  type CreateOpportunityInput,
} from '../../../domain/entities/opportunity.entity.js';
import type { OpportunityRepository } from '../../../domain/repositories/opportunity.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { OpportunityDTO } from '../../dtos/crm.dto.js';
import { toOpportunityDTO } from '../../mappers/crm.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export type CreateOpportunityUseCaseInput = Omit<CreateOpportunityInput, 'id' | 'now'>;

export class CreateOpportunityUseCase {
  constructor(
    private readonly opportunities: OpportunityRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateOpportunityUseCaseInput): Promise<OpportunityDTO> {
    const opportunity = Opportunity.create({
      id: this.idGenerator.generate(),
      name: input.name,
      contactName: input.contactName,
      email: input.email,
      phoneNumber: input.phoneNumber,
      destination: input.destination,
      estimatedValue: input.estimatedValue,
      stage: input.stage,
      notes: input.notes,
    });

    await this.opportunities.save(opportunity);

    return toOpportunityDTO(opportunity);
  }
}

export interface ListOpportunitiesInput {
  page?: number;
  limit?: number;
}

export class ListOpportunitiesUseCase {
  constructor(private readonly opportunities: OpportunityRepository) {}

  async execute(input: ListOpportunitiesInput = {}): Promise<Paginated<OpportunityDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.opportunities.list({ page, limit });

    return toPaginated(items.map(toOpportunityDTO), total, page, limit);
  }
}
