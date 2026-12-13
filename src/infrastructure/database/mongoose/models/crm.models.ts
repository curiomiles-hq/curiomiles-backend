import mongoose, { Schema } from 'mongoose';

import {
  BOOKING_ADD_ON_SERVICES,
  BOOKING_DEDUCTIBLE_SERVICES,
  FRESH_LEAD_STATUSES,
  LEAD_ACTIVITY_CHANNELS,
  LEAD_BOOKING_KINDS,
  type AssignedUser,
  type BookingAddOn,
  type BookingDeductible,
  type BookingPricing,
  type BookingPrimaryTraveller,
  type FreshLeadStatus,
  type LeadActivity,
  type LeadBooking,
  type LeadNote,
  type SalesProfile,
} from '../../../../domain/entities/fresh-lead.entity.js';
import type { OpportunityStage } from '../../../../domain/entities/opportunity.entity.js';

export interface FreshLeadDocument {
  _id: string;
  leadInfo: {
    name: string;
    phoneNumber: string;
    destination: string;
    email: string;
    autoLeadCreationTime: string;
  };
  leadSource: {
    leadSourceUrl: string;
    leadSourcePosition: string;
  };
  leadUtmSource: {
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
  };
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

export interface OpportunityDocument {
  _id: string;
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

const schemaOptions = { versionKey: false, timestamps: false } as const;
const nestedOptions = { _id: false, versionKey: false } as const;

const leadInfoSchema = new Schema<FreshLeadDocument['leadInfo']>(
  {
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, default: '', trim: true },
    destination: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    autoLeadCreationTime: { type: String, required: true },
  },
  nestedOptions,
);

const leadSourceSchema = new Schema<FreshLeadDocument['leadSource']>(
  {
    leadSourceUrl: { type: String, default: '', trim: true },
    leadSourcePosition: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const leadUtmSourceSchema = new Schema<FreshLeadDocument['leadUtmSource']>(
  {
    utmSource: { type: String, default: '', trim: true },
    utmMedium: { type: String, default: '', trim: true },
    utmCampaign: { type: String, default: '', trim: true },
    utmTerm: { type: String, default: '', trim: true },
    utmId: { type: String, default: '', trim: true },
    ad: { type: String, default: '', trim: true },
    adId: { type: String, default: '', trim: true },
    adName: { type: String, default: '', trim: true },
    campaignId: { type: String, default: '', trim: true },
    campaignName: { type: String, default: '', trim: true },
    campaignType: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const assignedUserSchema = new Schema<AssignedUser>(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
  },
  nestedOptions,
);

const salesProfileSchema = new Schema<SalesProfile>(
  {
    budget: { type: Number, default: null, min: 0 },
    travelDate: { type: String, default: null },
    travellers: { type: Number, default: null, min: 1 },
    requirements: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const actorSchema = new Schema<{ userId: string; name: string }>(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
  },
  nestedOptions,
);

const activitySchema = new Schema<LeadActivity>(
  {
    id: { type: String, required: true },
    channel: { type: String, enum: LEAD_ACTIVITY_CHANNELS, required: true },
    summary: { type: String, required: true, trim: true },
    occurredAt: { type: String, required: true },
    createdBy: { type: actorSchema, required: true },
    createdAt: { type: String, required: true },
  },
  nestedOptions,
);

const noteSchema = new Schema<LeadNote>(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    createdBy: { type: actorSchema, required: true },
    createdAt: { type: String, required: true },
  },
  nestedOptions,
);

const bookingPrimaryTravellerSchema = new Schema<BookingPrimaryTraveller>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    mobileCountryCode: { type: String, default: '', trim: true },
    mobileNumber: { type: String, default: '', trim: true },
    whatsappNumber: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const bookingPricingSchema = new Schema<BookingPricing>(
  {
    lineId: { type: String, default: null },
    label: { type: String, required: true, trim: true },
    costToUs: { type: Number, default: null, min: 0 },
    baseCost: { type: Number, default: null, min: 0 },
    slashedCost: { type: Number, default: null, min: 0 },
    cost: { type: Number, default: null, min: 0 },
  },
  nestedOptions,
);

const bookingAddOnSchema = new Schema<BookingAddOn>(
  {
    id: { type: String, required: true },
    service: { type: String, enum: BOOKING_ADD_ON_SERVICES, required: true },
    travellers: { type: Number, required: true, min: 1 },
    costToUsPerPerson: { type: Number, default: null, min: 0 },
    sellingAmountPerPerson: { type: Number, default: null, min: 0 },
    discountPerPerson: { type: Number, default: null, min: 0 },
    notes: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const bookingDeductibleSchema = new Schema<BookingDeductible>(
  {
    id: { type: String, required: true },
    service: { type: String, enum: BOOKING_DEDUCTIBLE_SERVICES, required: true },
    travellers: { type: Number, required: true, min: 1 },
    sellingPricePerPerson: { type: Number, default: null, min: 0 },
    costToUsPerPerson: { type: Number, default: null, min: 0 },
    notes: { type: String, default: '', trim: true },
  },
  nestedOptions,
);

const bookingSchema = new Schema<LeadBooking>(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: LEAD_BOOKING_KINDS, required: true },
    tripId: { type: String, default: null },
    tripTitle: { type: String, default: null },
    tripCode: { type: String, default: null },
    title: { type: String, required: true, trim: true },
    destination: { type: String, default: '', trim: true },
    travellers: { type: Number, default: null },
    startDate: { type: String, default: null },
    endDate: { type: String, default: null },
    serviceType: { type: String, default: null },
    serviceDate: { type: String, default: null },
    amount: { type: Number, default: null, min: 0 },
    notes: { type: String, default: '', trim: true },
    primaryTraveller: { type: bookingPrimaryTravellerSchema, default: null },
    pricing: { type: bookingPricingSchema, default: null },
    discountPerPerson: { type: Number, default: null, min: 0 },
    addOns: { type: [bookingAddOnSchema], default: [] },
    deductibles: { type: [bookingDeductibleSchema], default: [] },
    createdBy: { type: actorSchema, required: true },
    createdAt: { type: String, required: true },
  },
  nestedOptions,
);

const freshLeadSchema = new Schema<FreshLeadDocument>(
  {
    _id: { type: String, required: true },
    leadInfo: { type: leadInfoSchema, required: true },
    leadSource: { type: leadSourceSchema, required: true },
    leadUtmSource: { type: leadUtmSourceSchema, required: true },
    status: {
      type: String,
      enum: FRESH_LEAD_STATUSES,
      required: true,
      default: 'fresh',
    },
    isHot: { type: Boolean, required: true, default: false },
    assignedTo: { type: assignedUserSchema, default: null },
    salesProfile: {
      type: salesProfileSchema,
      default: () => ({
        budget: null,
        travelDate: null,
        travellers: null,
        requirements: '',
      }),
    },
    activities: { type: [activitySchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    bookings: { type: [bookingSchema], default: [] },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'crm_fresh_leads' },
);

freshLeadSchema.index({ createdAt: -1, _id: -1 });
freshLeadSchema.index({ 'leadInfo.email': 1 });
freshLeadSchema.index({ 'leadInfo.phoneNumber': 1 });
freshLeadSchema.index({ status: 1, 'assignedTo.userId': 1, createdAt: -1 });

const opportunitySchema = new Schema<OpportunityDocument>(
  {
    _id: { type: String, required: true },
    leadId: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    contactName: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    phoneNumber: { type: String, default: '', trim: true },
    destination: { type: String, default: '', trim: true },
    estimatedValue: { type: Number, default: null, min: 0 },
    stage: {
      type: String,
      enum: ['new', 'qualified', 'proposal', 'won', 'lost'] as const,
      required: true,
      default: 'new' as const,
    },
    notes: { type: String, default: '', trim: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'crm_opportunities' },
);

opportunitySchema.index({ createdAt: -1, _id: -1 });
opportunitySchema.index({ stage: 1 });
opportunitySchema.index({ leadId: 1 });

export const CrmFreshLeadModel = mongoose.model<FreshLeadDocument>('CrmFreshLead', freshLeadSchema);
export const CrmOpportunityModel = mongoose.model<OpportunityDocument>(
  'CrmOpportunity',
  opportunitySchema,
);
