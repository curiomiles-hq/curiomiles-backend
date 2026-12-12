import {
  Opportunity,
  type CreateOpportunityInput,
} from '../../../domain/entities/opportunity.entity.js';
import type { FreshLeadRepository } from '../../../domain/repositories/fresh-lead.repository.js';
import type { OpportunityRepository } from '../../../domain/repositories/opportunity.repository.js';
import { NotFoundError, ValidationError } from '../../errors/application.error.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { OpportunityDTO } from '../../dtos/crm.dto.js';
import { toOpportunityDTO } from '../../mappers/crm.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export type CreateOpportunityUseCaseInput = Omit<CreateOpportunityInput, 'id' | 'now'>;

export class CreateOpportunityUseCase {
  constructor(
    private readonly opportunities: OpportunityRepository,
    private readonly freshLeads: FreshLeadRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateOpportunityUseCaseInput): Promise<OpportunityDTO> {
    if (input.leadId) {
      const lead = await this.freshLeads.findById(input.leadId);
      if (!lead) {
        throw new NotFoundError(`Lead with id "${input.leadId}" was not found.`, 'LEAD_NOT_FOUND');
      }
      if (!lead.assignedTo) {
        throw new ValidationError(
          'Assign a salesperson to the lead before creating an opportunity.',
          'LEAD_NOT_ASSIGNED',
        );
      }
    }

    const opportunity = Opportunity.create({
      id: this.idGenerator.generate(),
      leadId: input.leadId ?? null,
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
