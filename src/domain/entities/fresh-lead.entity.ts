import { DomainError } from '../errors/domain.error.js';

export type FreshLeadStatus = 'fresh';

export interface LeadInfo {
  name: string;
  phoneNumber: string;
  destination: string;
  email: string;
  autoLeadCreationTime: string;
}

export interface LeadSource {
  leadSourceUrl: string;
  leadSourcePosition: string;
}

export interface LeadUtmSource {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmId: string;
  ad: string;
  adId: string;
  adName: string;
  campaignId: string;
  campaignName: string;
  campaignType: string;
}

export interface FreshLeadProps {
  id: string;
  leadInfo: LeadInfo;
  leadSource: LeadSource;
  leadUtmSource: LeadUtmSource;
  status: FreshLeadStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateFreshLeadInput {
  id: string;
  leadInfo: {
    name: string;
    phoneNumber?: string;
    destination?: string;
    email?: string;
    autoLeadCreationTime?: string;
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
  now?: Date;
}

const MAX_NAME_LENGTH = 150;
const MAX_PHONE_LENGTH = 40;
const MAX_DESTINATION_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;

function normalizeText(value: string | undefined | null): string {
  return (value ?? '').trim();
}

function normalizeEmail(value: string | undefined | null): string {
  const email = normalizeText(value).toLowerCase();
  if (!email) {
    return '';
  }
  if (email.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError('Lead email is invalid.', 'INVALID_LEAD_EMAIL');
  }
  return email;
}

function normalizeLeadName(value: string): string {
  const name = normalizeText(value);
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    throw new DomainError(
      `Lead name must be between 1 and ${MAX_NAME_LENGTH} characters.`,
      'INVALID_LEAD_NAME',
    );
  }
  return name;
}

function normalizeLeadTime(value: string | undefined, now: Date): string {
  const raw = normalizeText(value);
  if (!raw) {
    return now.toISOString();
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new DomainError(
      'Lead creation time must be a valid ISO-8601 value.',
      'INVALID_LEAD_TIME',
    );
  }
  return parsed.toISOString();
}

function normalizeSource(value: string | undefined | null, maxLength: number): string {
  const source = normalizeText(value);
  if (source.length > maxLength) {
    throw new DomainError('Lead source value is too long.', 'INVALID_LEAD_SOURCE');
  }
  return source;
}

function normalizeUtm(value: string | undefined | null): string {
  const utm = normalizeText(value);
  if (utm.length > 255) {
    throw new DomainError('Lead UTM value is too long.', 'INVALID_LEAD_UTM');
  }
  return utm;
}

export class FreshLead {
  private constructor(private readonly props: FreshLeadProps) {}

  static create(input: CreateFreshLeadInput): FreshLead {
    const now = input.now ?? new Date();
    const name = normalizeLeadName(input.leadInfo.name);
    const phoneNumber = normalizeText(input.leadInfo.phoneNumber);
    const destination = normalizeText(input.leadInfo.destination);
    const email = normalizeEmail(input.leadInfo.email);

    if (phoneNumber.length > MAX_PHONE_LENGTH) {
      throw new DomainError(
        `Lead phone number must be at most ${MAX_PHONE_LENGTH} characters.`,
        'INVALID_LEAD_PHONE',
      );
    }
    if (destination.length > MAX_DESTINATION_LENGTH) {
      throw new DomainError(
        `Lead destination must be at most ${MAX_DESTINATION_LENGTH} characters.`,
        'INVALID_LEAD_DESTINATION',
      );
    }

    return new FreshLead({
      id: input.id,
      leadInfo: {
        name,
        phoneNumber,
        destination,
        email,
        autoLeadCreationTime: normalizeLeadTime(input.leadInfo.autoLeadCreationTime, now),
      },
      leadSource: {
        leadSourceUrl: normalizeSource(input.leadSource?.leadSourceUrl, 2_000),
        leadSourcePosition: normalizeSource(input.leadSource?.leadSourcePosition, 200),
      },
      leadUtmSource: {
        utmSource: normalizeUtm(input.leadUtmSource?.utmSource),
        utmMedium: normalizeUtm(input.leadUtmSource?.utmMedium),
        utmCampaign: normalizeUtm(input.leadUtmSource?.utmCampaign),
        utmTerm: normalizeUtm(input.leadUtmSource?.utmTerm),
        utmId: normalizeUtm(input.leadUtmSource?.utmId),
        ad: normalizeUtm(input.leadUtmSource?.ad),
        adId: normalizeUtm(input.leadUtmSource?.adId),
        adName: normalizeUtm(input.leadUtmSource?.adName),
        campaignId: normalizeUtm(input.leadUtmSource?.campaignId),
        campaignName: normalizeUtm(input.leadUtmSource?.campaignName),
        campaignType: normalizeUtm(input.leadUtmSource?.campaignType),
      },
      status: 'fresh',
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: FreshLeadProps): FreshLead {
    return new FreshLead(props);
  }

  get id(): string {
    return this.props.id;
  }

  get leadInfo(): LeadInfo {
    return this.props.leadInfo;
  }

  get leadSource(): LeadSource {
    return this.props.leadSource;
  }

  get leadUtmSource(): LeadUtmSource {
    return this.props.leadUtmSource;
  }

  get status(): FreshLeadStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
