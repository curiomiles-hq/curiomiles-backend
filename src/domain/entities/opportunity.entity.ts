import { DomainError } from '../errors/domain.error.js';

export const OPPORTUNITY_STAGES = ['new', 'qualified', 'proposal', 'won', 'lost'] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export interface OpportunityProps {
  id: string;
  leadId: string | null;
  name: string;
  contactName: string;
  email: string;
  phoneNumber: string;
  destination: string;
  estimatedValue: number | null;
  stage: OpportunityStage;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOpportunityInput {
  id: string;
  leadId?: string | null;
  name: string;
  contactName?: string;
  email?: string;
  phoneNumber?: string;
  destination?: string;
  estimatedValue?: number | null;
  stage?: OpportunityStage;
  notes?: string;
  now?: Date;
}

const MAX_NAME_LENGTH = 150;
const MAX_CONTACT_LENGTH = 150;
const MAX_EMAIL_LENGTH = 254;
const MAX_PHONE_LENGTH = 40;
const MAX_DESTINATION_LENGTH = 200;
const MAX_NOTES_LENGTH = 5_000;

function normalizeText(value: string | undefined | null): string {
  return (value ?? '').trim();
}

function normalizeName(value: string): string {
  const name = normalizeText(value);
  if (name.length < 2 || name.length > MAX_NAME_LENGTH) {
    throw new DomainError(
      `Opportunity name must be between 2 and ${MAX_NAME_LENGTH} characters.`,
      'INVALID_OPPORTUNITY_NAME',
    );
  }
  return name;
}

function normalizeEmail(value: string | undefined | null): string {
  const email = normalizeText(value).toLowerCase();
  if (!email) {
    return '';
  }
  if (email.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError('Opportunity email is invalid.', 'INVALID_OPPORTUNITY_EMAIL');
  }
  return email;
}

function normalizeValue(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new DomainError(
      'Estimated value must be a non-negative number.',
      'INVALID_OPPORTUNITY_VALUE',
    );
  }
  return Math.round(value * 100) / 100;
}

function normalizeStage(value: OpportunityStage | undefined): OpportunityStage {
  const stage = value ?? 'new';
  if (!OPPORTUNITY_STAGES.includes(stage)) {
    throw new DomainError(`Unknown opportunity stage "${stage}".`, 'INVALID_OPPORTUNITY_STAGE');
  }
  return stage;
}

export class Opportunity {
  private constructor(private readonly props: OpportunityProps) {}

  static create(input: CreateOpportunityInput): Opportunity {
    const now = input.now ?? new Date();
    const contactName = normalizeText(input.contactName);
    const phoneNumber = normalizeText(input.phoneNumber);
    const destination = normalizeText(input.destination);
    const notes = normalizeText(input.notes);

    if (contactName.length > MAX_CONTACT_LENGTH) {
      throw new DomainError(
        `Contact name must be at most ${MAX_CONTACT_LENGTH} characters.`,
        'INVALID_OPPORTUNITY_CONTACT',
      );
    }
    if (phoneNumber.length > MAX_PHONE_LENGTH) {
      throw new DomainError(
        `Phone number must be at most ${MAX_PHONE_LENGTH} characters.`,
        'INVALID_OPPORTUNITY_PHONE',
      );
    }
    if (destination.length > MAX_DESTINATION_LENGTH) {
      throw new DomainError(
        `Destination must be at most ${MAX_DESTINATION_LENGTH} characters.`,
        'INVALID_OPPORTUNITY_DESTINATION',
      );
    }
    if (notes.length > MAX_NOTES_LENGTH) {
      throw new DomainError(
        `Notes must be at most ${MAX_NOTES_LENGTH} characters.`,
        'INVALID_OPPORTUNITY_NOTES',
      );
    }

    return new Opportunity({
      id: input.id,
      leadId: normalizeText(input.leadId) || null,
      name: normalizeName(input.name),
      contactName,
      email: normalizeEmail(input.email),
      phoneNumber,
      destination,
      estimatedValue: normalizeValue(input.estimatedValue),
      stage: normalizeStage(input.stage),
      notes,
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: OpportunityProps): Opportunity {
    return new Opportunity(props);
  }

  get id(): string {
    return this.props.id;
  }

  get leadId(): string | null {
    return this.props.leadId;
  }

  get name(): string {
    return this.props.name;
  }

  get contactName(): string {
    return this.props.contactName;
  }

  get email(): string {
    return this.props.email;
  }

  get phoneNumber(): string {
    return this.props.phoneNumber;
  }

  get destination(): string {
    return this.props.destination;
  }

  get estimatedValue(): number | null {
    return this.props.estimatedValue;
  }

  get stage(): OpportunityStage {
    return this.props.stage;
  }

  get notes(): string {
    return this.props.notes;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
