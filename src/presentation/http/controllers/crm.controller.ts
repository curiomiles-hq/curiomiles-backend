import type { Request, Response } from 'express';

import type {
  AddLeadActivityUseCase,
  AddLeadBookingUseCase,
  AddLeadNoteUseCase,
  CreateFreshLeadUseCase,
  GetFreshLeadUseCase,
  ListCrmAssigneesUseCase,
  ListFreshLeadsUseCase,
  ListFreshLeadUtmOptionsUseCase,
  UpdateFreshLeadUseCase,
} from '../../../application/use-cases/crm/fresh-lead.use-cases.js';
import type {
  CreateOpportunityUseCase,
  ListOpportunitiesUseCase,
} from '../../../application/use-cases/crm/opportunity.use-cases.js';
import type { GetSalesPerformanceUseCase } from '../../../application/use-cases/crm/sales-performance.use-case.js';
import { getInternalPrincipal } from '../middlewares/internal-auth.middleware.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  addLeadActivitySchema,
  addLeadBookingSchema,
  addLeadNoteSchema,
  createFreshLeadSchema,
  createOpportunitySchema,
  listFreshLeadsQuerySchema,
  listOpportunitiesQuerySchema,
  updateFreshLeadSchema,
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
    private readonly listFreshLeadUtmOptionsUseCase: ListFreshLeadUtmOptionsUseCase,
    private readonly getFreshLeadUseCase: GetFreshLeadUseCase,
    private readonly updateFreshLeadUseCase: UpdateFreshLeadUseCase,
    private readonly addLeadActivityUseCase: AddLeadActivityUseCase,
    private readonly addLeadNoteUseCase: AddLeadNoteUseCase,
    private readonly addLeadBookingUseCase: AddLeadBookingUseCase,
    private readonly listCrmAssigneesUseCase: ListCrmAssigneesUseCase,
    private readonly createOpportunityUseCase: CreateOpportunityUseCase,
    private readonly listOpportunitiesUseCase: ListOpportunitiesUseCase,
    private readonly getSalesPerformanceUseCase: GetSalesPerformanceUseCase,
  ) {}

  listLeads = async (request: Request, response: Response): Promise<void> => {
    const query = listFreshLeadsQuerySchema.parse(request.query);
    const result = await this.listFreshLeadsUseCase.execute({
      page: query.page,
      limit: query.limit,
      search: query.q,
      from: query.from,
      to: query.to,
      status: query.status,
      isHot: query.isHot,
      assignedTo: query.assignedTo,
      utm: {
        utmSource: query.utmSource,
        utmMedium: query.utmMedium,
        utmCampaign: query.utmCampaign,
        utmTerm: query.utmTerm,
        utmId: query.utmId,
        ad: query.ad,
        adId: query.adId,
        adName: query.adName,
        campaignId: query.campaignId,
        campaignName: query.campaignName,
        campaignType: query.campaignType,
      },
    });

    response.status(200).json(result);
  };

  listLeadUtmOptions = async (_request: Request, response: Response): Promise<void> => {
    const options = await this.listFreshLeadUtmOptionsUseCase.execute();

    response.status(200).json({ data: options });
  };

  getLead = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const lead = await this.getFreshLeadUseCase.execute(id);

    response.status(200).json({ data: lead });
  };

  updateLead = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateFreshLeadSchema.parse(request.body);
    const lead = await this.updateFreshLeadUseCase.execute(id, input);

    response.status(200).json({ data: lead });
  };

  addActivity = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const { id } = idParamsSchema.parse(request.params);
    const input = addLeadActivitySchema.parse(request.body);
    const lead = await this.addLeadActivityUseCase.execute(id, {
      ...input,
      actor: { userId: principal.user.id, name: principal.user.name },
    });

    response.status(201).json({ data: lead });
  };

  addNote = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const { id } = idParamsSchema.parse(request.params);
    const input = addLeadNoteSchema.parse(request.body);
    const lead = await this.addLeadNoteUseCase.execute(id, {
      ...input,
      actor: { userId: principal.user.id, name: principal.user.name },
    });

    response.status(201).json({ data: lead });
  };

  addBooking = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const { id } = idParamsSchema.parse(request.params);
    const input = addLeadBookingSchema.parse(request.body);
    const lead = await this.addLeadBookingUseCase.execute(id, {
      ...input,
      actor: { userId: principal.user.id, name: principal.user.name },
    });

    response.status(201).json({ data: lead });
  };

  listAssignees = async (_request: Request, response: Response): Promise<void> => {
    const assignees = await this.listCrmAssigneesUseCase.execute();

    response.status(200).json({ data: assignees });
  };

  getSalesPerformance = async (_request: Request, response: Response): Promise<void> => {
    const performance = await this.getSalesPerformanceUseCase.execute();

    response.status(200).json({ data: performance });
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
