import {
  FreshLead,
  type AddLeadActivityInput,
  type AddLeadBookingInput,
  type AddLeadNoteInput,
  type BookingAddOnInput,
  type BookingDeductibleInput,
  type BookingPricingInput,
  type BookingPrimaryTraveller,
  type CreateFreshLeadInput,
  type FreshLeadStatus,
  type LeadActivityChannel,
  type LeadBookingKind,
  type SalesProfile,
  type UpdateFreshLeadInput,
} from '../../../domain/entities/fresh-lead.entity.js';
import type {
  FreshLeadRepository,
  FreshLeadUtmFilters,
  FreshLeadUtmOptions,
} from '../../../domain/repositories/fresh-lead.repository.js';
import type { InternalUserRepository } from '../../../domain/repositories/internal-user.repository.js';
import type { TripRepository } from '../../../domain/repositories/trip.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { CrmAssigneeDTO, FreshLeadDTO } from '../../dtos/crm.dto.js';
import { NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toFreshLeadDTO } from '../../mappers/crm.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export type CreateFreshLeadUseCaseInput = Omit<CreateFreshLeadInput, 'id' | 'now'>;

export interface Actor {
  userId: string;
  name: string;
}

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
  search?: string;
  from?: Date;
  to?: Date;
  status?: FreshLeadStatus;
  isHot?: boolean;
  assignedTo?: string;
  utm?: FreshLeadUtmFilters;
}

export class ListFreshLeadsUseCase {
  constructor(private readonly leads: FreshLeadRepository) {}

  async execute(input: ListFreshLeadsInput = {}): Promise<Paginated<FreshLeadDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.leads.list({
      page,
      limit,
      search: input.search || undefined,
      createdFrom: input.from,
      createdTo: input.to,
      status: input.status,
      isHot: input.isHot,
      assignedToId: input.assignedTo === 'unassigned' ? null : input.assignedTo || undefined,
      utm: input.utm,
    });
    const now = new Date();

    return toPaginated(
      items.map((lead) => toFreshLeadDTO(lead, now)),
      total,
      page,
      limit,
    );
  }
}

export class ListFreshLeadUtmOptionsUseCase {
  constructor(private readonly leads: FreshLeadRepository) {}

  async execute(): Promise<FreshLeadUtmOptions> {
    return this.leads.listUtmOptions();
  }
}

export class GetFreshLeadUseCase {
  constructor(private readonly leads: FreshLeadRepository) {}

  async execute(id: string): Promise<FreshLeadDTO> {
    const lead = await this.leads.findById(id);
    if (!lead) {
      throw new NotFoundError(`Lead with id "${id}" was not found.`, 'LEAD_NOT_FOUND');
    }
    return toFreshLeadDTO(lead);
  }
}

export interface UpdateFreshLeadUseCaseInput {
  leadInfo?: {
    name?: string;
    phoneNumber?: string;
    destination?: string;
    email?: string;
  };
  leadSource?: {
    leadSourceUrl?: string;
    leadSourcePosition?: string;
  };
  leadUtmSource?: {
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmTerm?: string;
    utmId?: string;
    ad?: string;
    adId?: string;
    adName?: string;
    campaignId?: string;
    campaignName?: string;
    campaignType?: string;
  };
  status?: FreshLeadStatus;
  isHot?: boolean;
  assignedToId?: string | null;
  salesProfile?: Partial<SalesProfile>;
}

export class UpdateFreshLeadUseCase {
  constructor(
    private readonly leads: FreshLeadRepository,
    private readonly internalUsers: InternalUserRepository,
  ) {}

  async execute(id: string, input: UpdateFreshLeadUseCaseInput): Promise<FreshLeadDTO> {
    const lead = await this.leads.findById(id);
    if (!lead) {
      throw new NotFoundError(`Lead with id "${id}" was not found.`, 'LEAD_NOT_FOUND');
    }

    let assignedTo = lead.assignedTo;
    if (input.assignedToId !== undefined) {
      if (input.assignedToId === null) {
        assignedTo = null;
      } else {
        const user = await this.internalUsers.findById(input.assignedToId);
        if (!user) {
          throw new NotFoundError(
            `Internal user with id "${input.assignedToId}" was not found.`,
            'INTERNAL_USER_NOT_FOUND',
          );
        }
        if (user.status !== 'active') {
          throw new ValidationError(
            'A lead can only be assigned to an active internal user.',
            'INVALID_ASSIGNEE',
          );
        }
        assignedTo = {
          userId: user.id,
          name: user.name,
          email: user.email,
        };
      }
    }

    const changed: UpdateFreshLeadInput = {
      leadInfo: input.leadInfo,
      leadSource: input.leadSource,
      leadUtmSource: input.leadUtmSource,
      status: input.status,
      isHot: input.isHot,
      assignedTo,
      salesProfile: input.salesProfile,
    };

    const updated = lead.updateDetails(changed);
    await this.leads.update(updated);

    return toFreshLeadDTO(updated);
  }
}

export interface AddLeadActivityUseCaseInput {
  channel: LeadActivityChannel;
  summary: string;
  occurredAt?: string;
  actor: Actor;
}

export class AddLeadActivityUseCase {
  constructor(
    private readonly leads: FreshLeadRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(leadId: string, input: AddLeadActivityUseCaseInput): Promise<FreshLeadDTO> {
    const lead = await this.loadLead(leadId);
    const updated = lead.addActivity({
      id: this.idGenerator.generate(),
      channel: input.channel,
      summary: input.summary,
      occurredAt: input.occurredAt,
      createdBy: input.actor,
    } satisfies AddLeadActivityInput);

    await this.leads.update(updated);
    return toFreshLeadDTO(updated);
  }

  private async loadLead(id: string): Promise<FreshLead> {
    const lead = await this.leads.findById(id);
    if (!lead) {
      throw new NotFoundError(`Lead with id "${id}" was not found.`, 'LEAD_NOT_FOUND');
    }
    return lead;
  }
}

export interface AddLeadNoteUseCaseInput {
  text: string;
  actor: Actor;
}

export class AddLeadNoteUseCase {
  constructor(
    private readonly leads: FreshLeadRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(leadId: string, input: AddLeadNoteUseCaseInput): Promise<FreshLeadDTO> {
    const lead = await this.leads.findById(leadId);
    if (!lead) {
      throw new NotFoundError(`Lead with id "${leadId}" was not found.`, 'LEAD_NOT_FOUND');
    }

    const updated = lead.addNote({
      id: this.idGenerator.generate(),
      text: input.text,
      createdBy: input.actor,
    } satisfies AddLeadNoteInput);

    await this.leads.update(updated);
    return toFreshLeadDTO(updated);
  }
}

export interface AddLeadBookingUseCaseInput {
  kind: LeadBookingKind;
  tripId?: string | null;
  title: string;
  destination?: string;
  travellers?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  serviceType?: string | null;
  serviceDate?: string | null;
  amount?: number | null;
  notes?: string;
  primaryTraveller?: BookingPrimaryTraveller | null;
  pricing?: BookingPricingInput | null;
  discountPerPerson?: number | null;
  addOns?: BookingAddOnInput[];
  deductibles?: BookingDeductibleInput[];
  actor: Actor;
}

export class AddLeadBookingUseCase {
  constructor(
    private readonly leads: FreshLeadRepository,
    private readonly trips: TripRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(leadId: string, input: AddLeadBookingUseCaseInput): Promise<FreshLeadDTO> {
    const lead = await this.leads.findById(leadId);
    if (!lead) {
      throw new NotFoundError(`Lead with id "${leadId}" was not found.`, 'LEAD_NOT_FOUND');
    }

    let trip: Awaited<ReturnType<TripRepository['findById']>> = null;
    if (input.kind === 'trip' && input.tripId?.trim()) {
      trip = await this.trips.findById(input.tripId.trim());
      if (!trip) {
        throw new ValidationError(
          `Trip "${input.tripId}" was not found in the trip catalogue.`,
          'BOOKING_TRIP_NOT_FOUND',
        );
      }
    }

    const updated = lead.addBooking({
      id: this.idGenerator.generate(),
      kind: input.kind,
      tripId: trip?.id ?? null,
      tripTitle: trip?.title ?? null,
      tripCode: trip?.tripCode ?? null,
      title: input.title,
      destination: input.destination,
      travellers: input.travellers,
      startDate: input.startDate,
      endDate: input.endDate,
      serviceType: input.serviceType,
      serviceDate: input.serviceDate,
      amount: input.amount,
      notes: input.notes,
      primaryTraveller: input.primaryTraveller,
      pricing: input.pricing,
      discountPerPerson: input.discountPerPerson,
      addOns: input.addOns,
      deductibles: input.deductibles,
      createdBy: input.actor,
    } satisfies AddLeadBookingInput);

    await this.leads.update(updated);
    return toFreshLeadDTO(updated);
  }
}

export class ListCrmAssigneesUseCase {
  constructor(private readonly users: InternalUserRepository) {}

  async execute(): Promise<CrmAssigneeDTO[]> {
    const { items } = await this.users.list({ status: 'active' }, { page: 1, limit: 100 });

    return items.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
    }));
  }
}
