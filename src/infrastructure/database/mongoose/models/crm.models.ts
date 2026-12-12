import mongoose, { Schema } from 'mongoose';

import type { FreshLeadStatus } from '../../../../domain/entities/fresh-lead.entity.js';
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
  createdAt: Date;
  updatedAt: Date;
}

export interface OpportunityDocument {
  _id: string;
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

const leadInfoSchema = new Schema<FreshLeadDocument['leadInfo']>(
  {
    name: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, default: '', trim: true },
    destination: { type: String, required: true, default: '', trim: true },
    email: { type: String, required: true, default: '', trim: true, lowercase: true },
    autoLeadCreationTime: { type: String, required: true },
  },
  { _id: false, versionKey: false },
);

const leadSourceSchema = new Schema<FreshLeadDocument['leadSource']>(
  {
    leadSourceUrl: { type: String, required: true, default: '', trim: true },
    leadSourcePosition: { type: String, required: true, default: '', trim: true },
  },
  { _id: false, versionKey: false },
);

const leadUtmSourceSchema = new Schema<FreshLeadDocument['leadUtmSource']>(
  {
    utmSource: { type: String, required: true, default: '', trim: true },
    utmMedium: { type: String, required: true, default: '', trim: true },
    utmCampaign: { type: String, required: true, default: '', trim: true },
    utmTerm: { type: String, required: true, default: '', trim: true },
    utmId: { type: String, required: true, default: '', trim: true },
    ad: { type: String, required: true, default: '', trim: true },
    adId: { type: String, required: true, default: '', trim: true },
    adName: { type: String, required: true, default: '', trim: true },
    campaignId: { type: String, required: true, default: '', trim: true },
    campaignName: { type: String, required: true, default: '', trim: true },
    campaignType: { type: String, required: true, default: '', trim: true },
  },
  { _id: false, versionKey: false },
);

const freshLeadSchema = new Schema<FreshLeadDocument>(
  {
    _id: { type: String, required: true },
    leadInfo: { type: leadInfoSchema, required: true },
    leadSource: { type: leadSourceSchema, required: true },
    leadUtmSource: { type: leadUtmSourceSchema, required: true },
    status: {
      type: String,
      enum: ['fresh'] as const,
      required: true,
      default: 'fresh' as const,
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'crm_fresh_leads' },
);

freshLeadSchema.index({ createdAt: -1, _id: -1 });
freshLeadSchema.index({ 'leadInfo.email': 1 });
freshLeadSchema.index({ 'leadInfo.phoneNumber': 1 });

const opportunitySchema = new Schema<OpportunityDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, default: '', trim: true },
    email: { type: String, required: true, default: '', trim: true, lowercase: true },
    phoneNumber: { type: String, required: true, default: '', trim: true },
    destination: { type: String, required: true, default: '', trim: true },
    estimatedValue: { type: Number, default: null, min: 0 },
    stage: {
      type: String,
      enum: ['new', 'qualified', 'proposal', 'won', 'lost'] as const,
      required: true,
      default: 'new' as const,
    },
    notes: { type: String, required: true, default: '', trim: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...schemaOptions, collection: 'crm_opportunities' },
);

opportunitySchema.index({ createdAt: -1, _id: -1 });
opportunitySchema.index({ stage: 1 });

export const CrmFreshLeadModel = mongoose.model<FreshLeadDocument>('CrmFreshLead', freshLeadSchema);
export const CrmOpportunityModel = mongoose.model<OpportunityDocument>(
  'CrmOpportunity',
  opportunitySchema,
);
