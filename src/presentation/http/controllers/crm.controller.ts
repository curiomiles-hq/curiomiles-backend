import type { Request, Response } from 'express';

import type {
  CreateFreshLeadUseCase,
  ListFreshLeadsUseCase,
} from '../../../application/use-cases/crm/fresh-lead.use-cases.js';
import type {
  CreateOpportunityUseCase,
  ListOpportunitiesUseCase,
} from '../../../application/use-cases/crm/opportunity.use-cases.js';
import {
  createFreshLeadSchema,
  createOpportunitySchema,
  listFreshLeadsQuerySchema,
  listOpportunitiesQuerySchema,
} from '../schemas/crm.schemas.js';

export class CrmLeadIntakeController {
  constructor(private readonly createFreshLead: CreateFreshLeadUseCase) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const payload = createFreshLeadSchema.parse(request.body);
    const lead = await this.createFreshLead.execute({
      leadInfo: payload.leadData.leadInfo,
      leadSource: payload.leadData.leadSource,
      leadUtmSource: payload.leadData.leadUtmSource,
    });

    response.status(201).json({ data: lead });
  };
}

export class CrmInternalController {
  constructor(
    private readonly listFreshLeadsUseCase: ListFreshLeadsUseCase,
    private readonly createOpportunityUseCase: CreateOpportunityUseCase,
    private readonly listOpportunitiesUseCase: ListOpportunitiesUseCase,
  ) {}

  listLeads = async (request: Request, response: Response): Promise<void> => {
    const query = listFreshLeadsQuerySchema.parse(request.query);
    const result = await this.listFreshLeadsUseCase.execute(query);

    response.status(200).json(result);
  };

  listOpportunities = async (request: Request, response: Response): Promise<void> => {
    const query = listOpportunitiesQuerySchema.parse(request.query);
    const result = await this.listOpportunitiesUseCase.execute(query);

    response.status(200).json(result);
  };

  createOpportunity = async (request: Request, response: Response): Promise<void> => {
    const input = createOpportunitySchema.parse(request.body);
    const opportunity = await this.createOpportunityUseCase.execute(input);

    response.status(201).json({ data: opportunity });
  };
}
