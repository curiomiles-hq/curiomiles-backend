import { DomainError } from '../errors/domain.error.js';

export const FRESH_LEAD_STATUSES = ['fresh', 'follow_up', 'lost', 'won', 'unassigned'] as const;
export type FreshLeadStatus = (typeof FRESH_LEAD_STATUSES)[number];

export const LEAD_ACTIVITY_CHANNELS = ['call', 'email', 'whatsapp', 'meeting', 'other'] as const;
export type LeadActivityChannel = (typeof LEAD_ACTIVITY_CHANNELS)[number];

export const LEAD_BOOKING_KINDS = ['trip', 'service'] as const;
export type LeadBookingKind = (typeof LEAD_BOOKING_KINDS)[number];

export const BOOKING_ADD_ON_SERVICES = [
  'single_room_sharing',
  'double_room_sharing',
  'visa',
  'travel_insurance',
  'early_check_in',
  'other',
] as const;
export type BookingAddOnService = (typeof BOOKING_ADD_ON_SERVICES)[number];

export const BOOKING_DEDUCTIBLE_SERVICES = ['base_package'] as const;
export type BookingDeductibleService = (typeof BOOKING_DEDUCTIBLE_SERVICES)[number];

export interface BookingPrimaryTraveller {
  name: string;
  email: string;
  mobileCountryCode: string;
  mobileNumber: string;
  whatsappNumber: string;
}

export interface BookingPricing {
  lineId: string | null;
  label: string;
  costToUs: number | null;
  baseCost: number | null;
  slashedCost: number | null;
  cost: number | null;
}

export interface BookingAddOn {
  id: string;
  service: BookingAddOnService;
  travellers: number;
  costToUsPerPerson: number | null;
  sellingAmountPerPerson: number | null;
  discountPerPerson: number | null;
  notes: string;
}

export interface BookingDeductible {
  id: string;
  service: BookingDeductibleService;
  travellers: number;
  sellingPricePerPerson: number | null;
  costToUsPerPerson: number | null;
  notes: string;
}

export interface BookingPricingInput {
  lineId?: string | null;
  label: string;
  costToUs?: number | null;
  baseCost?: number | null;
  slashedCost?: number | null;
  cost?: number | null;
}

export interface BookingAddOnInput {
  id: string;
  service: BookingAddOnService;
  travellers: number;
  costToUsPerPerson?: number | null;
  sellingAmountPerPerson?: number | null;
  discountPerPerson?: number | null;
  notes?: string;
}

export interface BookingDeductibleInput {
  id: string;
  service: BookingDeductibleService;
  travellers: number;
  sellingPricePerPerson?: number | null;
  costToUsPerPerson?: number | null;
  notes?: string;
}

export type LeadAgeStage = 'fresh' | 'warm' | 'aging' | 'stale' | 'cold';

export interface LeadAgeInfo {
  stage: LeadAgeStage;
  label: string;
  ageHours: number;
}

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

export const LEAD_UTM_FIELDS = [
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'utmTerm',
  'utmId',
  'ad',
  'adId',
  'adName',
  'campaignId',
  'campaignName',
  'campaignType',
] as const satisfies readonly (keyof LeadUtmSource)[];

export type LeadUtmField = (typeof LEAD_UTM_FIELDS)[number];

export interface AssignedUser {
  userId: string;
  name: string;
  email: string;
}

export interface SalesProfile {
  budget: number | null;
  travelDate: string | null;
  travellers: number | null;
  requirements: string;
}

export interface LeadActivity {
  id: string;
  channel: LeadActivityChannel;
  summary: string;
  occurredAt: string;
  createdBy: { userId: string; name: string };
  createdAt: string;
}

export interface LeadNote {
  id: string;
  text: string;
  createdBy: { userId: string; name: string };
  createdAt: string;
}

export interface LeadBooking {
  id: string;
  kind: LeadBookingKind;
  tripId: string | null;
  tripTitle: string | null;
  tripCode: string | null;
  title: string;
  destination: string;
  travellers: number | null;
  startDate: string | null;
  endDate: string | null;
  serviceType: string | null;
  serviceDate: string | null;
  amount: number | null;
  notes: string;
  primaryTraveller: BookingPrimaryTraveller | null;
  pricing: BookingPricing | null;
  discountPerPerson: number | null;
  addOns: BookingAddOn[];
  deductibles: BookingDeductible[];
  createdBy: { userId: string; name: string };
  createdAt: string;
}

export interface FreshLeadProps {
  id: string;
  leadInfo: LeadInfo;
  leadSource: LeadSource;
  leadUtmSource: LeadUtmSource;
  status: FreshLeadStatus;
  isHot: boolean;
  assignedTo: AssignedUser | null;
  salesProfile: SalesProfile;
  activities: LeadActivity[];
  notes: LeadNote[];
  bookings: LeadBooking[];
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

export interface UpdateFreshLeadInput {
  leadInfo?: Partial<Pick<LeadInfo, 'name' | 'phoneNumber' | 'destination' | 'email'>>;
  leadSource?: Partial<LeadSource>;
  leadUtmSource?: Partial<LeadUtmSource>;
  status?: FreshLeadStatus;
  isHot?: boolean;
  assignedTo?: AssignedUser | null;
  salesProfile?: Partial<SalesProfile>;
}

export interface AddLeadActivityInput {
  id: string;
  channel: LeadActivityChannel;
  summary: string;
  occurredAt?: string;
  createdBy: { userId: string; name: string };
  now?: Date;
}

export interface AddLeadNoteInput {
  id: string;
  text: string;
  createdBy: { userId: string; name: string };
  now?: Date;
}

export interface AddLeadBookingInput {
  id: string;
  kind: LeadBookingKind;
  tripId?: string | null;
  tripTitle?: string | null;
  tripCode?: string | null;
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
  createdBy: { userId: string; name: string };
  now?: Date;
}

const MAX_NAME_LENGTH = 150;
const MAX_PHONE_LENGTH = 40;
const MAX_DESTINATION_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;
const MAX_REQUIREMENTS_LENGTH = 5_000;
const MAX_ACTIVITY_LENGTH = 3_000;
const MAX_NOTE_LENGTH = 5_000;
const MAX_BOOKING_NOTES_LENGTH = 5_000;
const MAX_BOOKING_LINE_NOTE_LENGTH = 1_000;
const MAX_BOOKING_LINES = 20;

export const EMPTY_SALES_PROFILE: SalesProfile = {
  budget: null,
  travelDate: null,
  travellers: null,
  requirements: '',
};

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

function normalizeOptionalDate(value: string | null | undefined, label: string): string | null {
  const raw = normalizeText(value);
  if (!raw) {
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new DomainError(`${label} must be a valid date.`, 'INVALID_LEAD_DATE');
  }
  return raw;
}

function normalizeOptionalNumber(value: number | null | undefined, label: string): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new DomainError(`${label} must be a non-negative number.`, 'INVALID_LEAD_AMOUNT');
  }
  return Math.round(value * 100) / 100;
}

function normalizeTravellers(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!Number.isInteger(value) || value < 1 || value > 100) {
    throw new DomainError('Travellers must be an integer between 1 and 100.', 'INVALID_TRAVELLERS');
  }
  return value;
}

function normalizeBookingPrimaryTraveller(
  input: BookingPrimaryTraveller | null | undefined,
): BookingPrimaryTraveller | null {
  if (!input) {
    return null;
  }

  const name = normalizeText(input.name);
  const email = normalizeText(input.email).toLowerCase();
  const mobileCountryCode = normalizeText(input.mobileCountryCode);
  const mobileNumber = normalizeText(input.mobileNumber);
  const whatsappNumber = normalizeText(input.whatsappNumber);

  if (name.length < 2 || name.length > MAX_NAME_LENGTH) {
    throw new DomainError(
      'Primary traveller name must be between 2 and 150 characters.',
      'INVALID_BOOKING_TRAVELLER',
    );
  }
  if (email && (email.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new DomainError('Primary traveller email is invalid.', 'INVALID_BOOKING_TRAVELLER');
  }
  if (mobileCountryCode && !/^\+?[0-9]{1,4}$/.test(mobileCountryCode)) {
    throw new DomainError('Mobile country code is invalid.', 'INVALID_BOOKING_TRAVELLER');
  }
  if (mobileNumber.length > MAX_PHONE_LENGTH || whatsappNumber.length > MAX_PHONE_LENGTH) {
    throw new DomainError('Traveller phone numbers are too long.', 'INVALID_BOOKING_TRAVELLER');
  }

  return { name, email, mobileCountryCode, mobileNumber, whatsappNumber };
}

function normalizeBookingPricing(
  input: BookingPricingInput | null | undefined,
): BookingPricing | null {
  if (!input) {
    return null;
  }
  const label = normalizeText(input.label);
  if (!label || label.length > MAX_NAME_LENGTH) {
    throw new DomainError('Pricing option label is invalid.', 'INVALID_BOOKING_PRICING');
  }

  return {
    lineId: normalizeText(input.lineId) || null,
    label,
    costToUs: normalizeOptionalNumber(input.costToUs, 'Pricing cost to us'),
    baseCost: normalizeOptionalNumber(input.baseCost, 'Pricing base cost'),
    slashedCost: normalizeOptionalNumber(input.slashedCost, 'Pricing slashed cost'),
    cost: normalizeOptionalNumber(input.cost, 'Pricing cost'),
  };
}

function normalizeBookingAddOns(input: BookingAddOnInput[] | undefined): BookingAddOn[] {
  const addOns = input ?? [];
  if (addOns.length > MAX_BOOKING_LINES) {
    throw new DomainError(
      `A booking can have at most ${MAX_BOOKING_LINES} add-ons.`,
      'TOO_MANY_BOOKING_ADD_ONS',
    );
  }

  const seen = new Set<string>();
  return addOns.map((addOn) => {
    const id = normalizeText(addOn.id);
    if (!id || seen.has(id)) {
      throw new DomainError('Add-on ids must be present and unique.', 'INVALID_BOOKING_ADD_ON');
    }
    seen.add(id);
    if (!BOOKING_ADD_ON_SERVICES.includes(addOn.service)) {
      throw new DomainError('Add-on service is invalid.', 'INVALID_BOOKING_ADD_ON');
    }
    if (!Number.isInteger(addOn.travellers) || addOn.travellers < 1 || addOn.travellers > 1_000) {
      throw new DomainError(
        'Add-on travellers must be between 1 and 1000.',
        'INVALID_BOOKING_ADD_ON',
      );
    }
    const notes = normalizeText(addOn.notes);
    if (notes.length > MAX_BOOKING_LINE_NOTE_LENGTH) {
      throw new DomainError('Add-on notes are too long.', 'INVALID_BOOKING_ADD_ON');
    }

    return {
      id,
      service: addOn.service,
      travellers: addOn.travellers,
      costToUsPerPerson: normalizeOptionalNumber(
        addOn.costToUsPerPerson,
        'Add-on cost to us per person',
      ),
      sellingAmountPerPerson: normalizeOptionalNumber(
        addOn.sellingAmountPerPerson,
        'Add-on selling amount per person',
      ),
      discountPerPerson: normalizeOptionalNumber(
        addOn.discountPerPerson,
        'Add-on discount per person',
      ),
      notes,
    };
  });
}

function normalizeBookingDeductibles(
  input: BookingDeductibleInput[] | undefined,
): BookingDeductible[] {
  const deductibles = input ?? [];
  if (deductibles.length > MAX_BOOKING_LINES) {
    throw new DomainError(
      `A booking can have at most ${MAX_BOOKING_LINES} deductibles.`,
      'TOO_MANY_BOOKING_DEDUCTIBLES',
    );
  }

  const seen = new Set<string>();
  return deductibles.map((deductible) => {
    const id = normalizeText(deductible.id);
    if (!id || seen.has(id)) {
      throw new DomainError(
        'Deductible ids must be present and unique.',
        'INVALID_BOOKING_DEDUCTIBLE',
      );
    }
    seen.add(id);
    if (!BOOKING_DEDUCTIBLE_SERVICES.includes(deductible.service)) {
      throw new DomainError('Deductible service is invalid.', 'INVALID_BOOKING_DEDUCTIBLE');
    }
    if (
      !Number.isInteger(deductible.travellers) ||
      deductible.travellers < 1 ||
      deductible.travellers > 1_000
    ) {
      throw new DomainError(
        'Deductible travellers must be between 1 and 1000.',
        'INVALID_BOOKING_DEDUCTIBLE',
      );
    }
    const notes = normalizeText(deductible.notes);
    if (notes.length > MAX_BOOKING_LINE_NOTE_LENGTH) {
      throw new DomainError('Deductible notes are too long.', 'INVALID_BOOKING_DEDUCTIBLE');
    }

    return {
      id,
      service: deductible.service,
      travellers: deductible.travellers,
      sellingPricePerPerson: normalizeOptionalNumber(
        deductible.sellingPricePerPerson,
        'Deductible selling price per person',
      ),
      costToUsPerPerson: normalizeOptionalNumber(
        deductible.costToUsPerPerson,
        'Deductible cost to us per person',
      ),
      notes,
    };
  });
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

function normalizeStatus(value: FreshLeadStatus | undefined): FreshLeadStatus {
  const status = value ?? 'fresh';
  if (!FRESH_LEAD_STATUSES.includes(status)) {
    throw new DomainError(`Unknown lead status "${status}".`, 'INVALID_LEAD_STATUS');
  }
  return status;
}

function normalizeActivityChannel(value: LeadActivityChannel): LeadActivityChannel {
  if (!LEAD_ACTIVITY_CHANNELS.includes(value)) {
    throw new DomainError(`Unknown activity channel "${value}".`, 'INVALID_ACTIVITY_CHANNEL');
  }
  return value;
}

function normalizeSalesProfile(
  current: SalesProfile,
  changes: Partial<SalesProfile> | undefined,
): SalesProfile {
  if (!changes) {
    return current;
  }

  const requirements =
    changes.requirements === undefined ? current.requirements : normalizeText(changes.requirements);
  if (requirements.length > MAX_REQUIREMENTS_LENGTH) {
    throw new DomainError(
      `Customer requirements must be at most ${MAX_REQUIREMENTS_LENGTH} characters.`,
      'INVALID_SALES_REQUIREMENTS',
    );
  }

  return {
    budget:
      changes.budget === undefined
        ? current.budget
        : normalizeOptionalNumber(changes.budget, 'Budget'),
    travelDate:
      changes.travelDate === undefined
        ? current.travelDate
        : normalizeOptionalDate(changes.travelDate, 'Travel date'),
    travellers:
      changes.travellers === undefined
        ? current.travellers
        : normalizeTravellers(changes.travellers),
    requirements,
  };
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
      isHot: false,
      assignedTo: null,
      salesProfile: { ...EMPTY_SALES_PROFILE },
      activities: [],
      notes: [],
      bookings: [],
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: FreshLeadProps): FreshLead {
    return new FreshLead({
      ...props,
      status: normalizeStatus(props.status),
      isHot: Boolean(props.isHot),
      assignedTo: props.assignedTo ?? null,
      salesProfile: { ...EMPTY_SALES_PROFILE, ...props.salesProfile },
      activities: props.activities ?? [],
      notes: props.notes ?? [],
      bookings: props.bookings ?? [],
    });
  }

  updateDetails(input: UpdateFreshLeadInput, now = new Date()): FreshLead {
    const leadInfo = {
      ...this.props.leadInfo,
      ...(input.leadInfo ?? {}),
      autoLeadCreationTime: this.props.leadInfo.autoLeadCreationTime,
    };
    const name = normalizeLeadName(leadInfo.name);
    const phoneNumber = normalizeText(leadInfo.phoneNumber);
    const destination = normalizeText(leadInfo.destination);
    const email = normalizeEmail(leadInfo.email);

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

    const mergedSource = { ...this.props.leadSource, ...(input.leadSource ?? {}) };
    const mergedUtm = { ...this.props.leadUtmSource, ...(input.leadUtmSource ?? {}) };

    return new FreshLead({
      ...this.props,
      leadInfo: {
        name,
        phoneNumber,
        destination,
        email,
        autoLeadCreationTime: leadInfo.autoLeadCreationTime,
      },
      leadSource: {
        leadSourceUrl: normalizeSource(mergedSource.leadSourceUrl, 2_000),
        leadSourcePosition: normalizeSource(mergedSource.leadSourcePosition, 200),
      },
      leadUtmSource: {
        utmSource: normalizeUtm(mergedUtm.utmSource),
        utmMedium: normalizeUtm(mergedUtm.utmMedium),
        utmCampaign: normalizeUtm(mergedUtm.utmCampaign),
        utmTerm: normalizeUtm(mergedUtm.utmTerm),
        utmId: normalizeUtm(mergedUtm.utmId),
        ad: normalizeUtm(mergedUtm.ad),
        adId: normalizeUtm(mergedUtm.adId),
        adName: normalizeUtm(mergedUtm.adName),
        campaignId: normalizeUtm(mergedUtm.campaignId),
        campaignName: normalizeUtm(mergedUtm.campaignName),
        campaignType: normalizeUtm(mergedUtm.campaignType),
      },
      status: input.status === undefined ? this.props.status : normalizeStatus(input.status),
      isHot: input.isHot ?? this.props.isHot,
      assignedTo: input.assignedTo === undefined ? this.props.assignedTo : input.assignedTo,
      salesProfile: normalizeSalesProfile(this.props.salesProfile, input.salesProfile),
      updatedAt: now,
    });
  }

  addActivity(input: AddLeadActivityInput): FreshLead {
    const summary = normalizeText(input.summary);
    if (summary.length === 0 || summary.length > MAX_ACTIVITY_LENGTH) {
      throw new DomainError(
        `Activity summary must be between 1 and ${MAX_ACTIVITY_LENGTH} characters.`,
        'INVALID_ACTIVITY_SUMMARY',
      );
    }

    const now = input.now ?? new Date();
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : now;
    if (Number.isNaN(occurredAt.getTime())) {
      throw new DomainError('Activity time is invalid.', 'INVALID_ACTIVITY_TIME');
    }

    return new FreshLead({
      ...this.props,
      activities: [
        ...this.props.activities,
        {
          id: input.id,
          channel: normalizeActivityChannel(input.channel),
          summary,
          occurredAt: occurredAt.toISOString(),
          createdBy: input.createdBy,
          createdAt: now.toISOString(),
        },
      ],
      updatedAt: now,
    });
  }

  addNote(input: AddLeadNoteInput): FreshLead {
    const text = normalizeText(input.text);
    if (text.length === 0 || text.length > MAX_NOTE_LENGTH) {
      throw new DomainError(
        `Note must be between 1 and ${MAX_NOTE_LENGTH} characters.`,
        'INVALID_NOTE',
      );
    }

    const now = input.now ?? new Date();

    return new FreshLead({
      ...this.props,
      notes: [
        ...this.props.notes,
        {
          id: input.id,
          text,
          createdBy: input.createdBy,
          createdAt: now.toISOString(),
        },
      ],
      updatedAt: now,
    });
  }

  addBooking(input: AddLeadBookingInput): FreshLead {
    const title = normalizeText(input.title);
    if (title.length < 2 || title.length > 150) {
      throw new DomainError(
        'Booking title must be between 2 and 150 characters.',
        'INVALID_BOOKING_TITLE',
      );
    }
    if (!LEAD_BOOKING_KINDS.includes(input.kind)) {
      throw new DomainError(`Unknown booking kind "${input.kind}".`, 'INVALID_BOOKING_KIND');
    }

    const now = input.now ?? new Date();
    const destination = normalizeText(input.destination);
    const notes = normalizeText(input.notes);
    if (destination.length > MAX_DESTINATION_LENGTH) {
      throw new DomainError('Booking destination is too long.', 'INVALID_BOOKING_DESTINATION');
    }
    if (notes.length > MAX_BOOKING_NOTES_LENGTH) {
      throw new DomainError('Booking notes are too long.', 'INVALID_BOOKING_NOTES');
    }

    const tripId = input.kind === 'trip' ? normalizeText(input.tripId) || null : null;
    const tripTitle = tripId ? normalizeText(input.tripTitle) : '';
    const tripCode = tripId ? normalizeText(input.tripCode) : '';
    if (tripId && (tripTitle.length < 2 || tripTitle.length > MAX_NAME_LENGTH)) {
      throw new DomainError(
        'Mapped trip title must be between 2 and 150 characters.',
        'INVALID_BOOKING_TRIP',
      );
    }
    if (tripCode.length > 50) {
      throw new DomainError('Mapped trip code is too long.', 'INVALID_BOOKING_TRIP');
    }

    const isTrip = input.kind === 'trip';
    const primaryTraveller = isTrip
      ? normalizeBookingPrimaryTraveller(input.primaryTraveller)
      : null;
    const pricing = isTrip ? normalizeBookingPricing(input.pricing) : null;
    const discountPerPerson = isTrip
      ? normalizeOptionalNumber(input.discountPerPerson, 'Discount per person')
      : null;
    const addOns = isTrip ? normalizeBookingAddOns(input.addOns) : [];
    const deductibles = isTrip ? normalizeBookingDeductibles(input.deductibles) : [];

    return new FreshLead({
      ...this.props,
      bookings: [
        ...this.props.bookings,
        {
          id: input.id,
          kind: input.kind,
          tripId,
          tripTitle: tripId ? tripTitle : null,
          tripCode: tripId && tripCode ? tripCode : null,
          title,
          destination,
          travellers: normalizeTravellers(input.travellers),
          startDate: normalizeOptionalDate(input.startDate, 'Start date'),
          endDate: normalizeOptionalDate(input.endDate, 'End date'),
          serviceType: normalizeText(input.serviceType) || null,
          serviceDate: normalizeOptionalDate(input.serviceDate, 'Service date'),
          amount: normalizeOptionalNumber(input.amount, 'Booking amount'),
          notes,
          primaryTraveller,
          pricing,
          discountPerPerson,
          addOns,
          deductibles,
          createdBy: input.createdBy,
          createdAt: now.toISOString(),
        },
      ],
      updatedAt: now,
    });
  }

  getAgeInfo(now = new Date()): LeadAgeInfo {
    const ageHours = Math.max(0, (now.getTime() - this.createdAt.getTime()) / 3_600_000);
    let stage: LeadAgeStage = 'fresh';
    let label = '0–24h';

    if (ageHours >= 24 * 14) {
      stage = 'cold';
      label = 'Cold · 14+ days';
    } else if (ageHours >= 24 * 7) {
      stage = 'stale';
      label = 'Stale · 7–14 days';
    } else if (ageHours >= 24 * 3) {
      stage = 'aging';
      label = 'Aging · 3–7 days';
    } else if (ageHours >= 24) {
      stage = 'warm';
      label = 'Warm · 1–3 days';
    }

    return { stage, label, ageHours: Math.round(ageHours * 10) / 10 };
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

  get isHot(): boolean {
    return this.props.isHot;
  }

  get assignedTo(): AssignedUser | null {
    return this.props.assignedTo;
  }

  get salesProfile(): SalesProfile {
    return this.props.salesProfile;
  }

  get activities(): LeadActivity[] {
    return this.props.activities;
  }

  get notes(): LeadNote[] {
    return this.props.notes;
  }

  get bookings(): LeadBooking[] {
    return this.props.bookings;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
