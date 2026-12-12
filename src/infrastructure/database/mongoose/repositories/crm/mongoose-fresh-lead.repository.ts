import type { QueryFilter } from 'mongoose';

import {
  LEAD_UTM_FIELDS,
  type FreshLead,
  type LeadUtmField,
} from '../../../../../domain/entities/fresh-lead.entity.js';
import type {
  FreshLeadRepository,
  FreshLeadUtmOptions,
  ListFreshLeadsOptions,
} from '../../../../../domain/repositories/fresh-lead.repository.js';
import type { PageResult } from '../../../../../domain/repositories/pagination.js';
import { toDomainFreshLead, toPersistenceFreshLead } from '../../mappers/crm.mapper.js';
import { CrmFreshLeadModel, type FreshLeadDocument } from '../../models/crm.models.js';
import { escapeRegex } from '../../utils/regex.js';

function buildFilter(options: ListFreshLeadsOptions): QueryFilter<FreshLeadDocument> {
  const filter: QueryFilter<FreshLeadDocument> = {};

  if (options.createdFrom || options.createdTo) {
    filter.createdAt = {
      ...(options.createdFrom ? { $gte: options.createdFrom } : {}),
      ...(options.createdTo ? { $lte: options.createdTo } : {}),
    };
  }
  if (options.status) {
    filter.status = options.status;
  }
  if (options.isHot !== undefined) {
    filter.isHot = options.isHot;
  }
  if (options.assignedToId === null) {
    filter.assignedTo = null;
  } else if (options.assignedToId) {
    filter['assignedTo.userId'] = options.assignedToId;
  }
  for (const field of LEAD_UTM_FIELDS) {
    const value = options.utm?.[field];
    if (value) {
      filter[`leadUtmSource.${field}`] = value;
    }
  }
  if (options.search) {
    // Substring search intentionally covers every lead, source, and attribution field.
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [
      { _id: pattern },
      { 'leadInfo.name': pattern },
      { 'leadInfo.phoneNumber': pattern },
      { 'leadInfo.destination': pattern },
      { 'leadInfo.email': pattern },
      { 'leadInfo.autoLeadCreationTime': pattern },
      { 'leadSource.leadSourceUrl': pattern },
      { 'leadSource.leadSourcePosition': pattern },
      { 'leadUtmSource.utmSource': pattern },
      { 'leadUtmSource.utmMedium': pattern },
      { 'leadUtmSource.utmCampaign': pattern },
      { 'leadUtmSource.utmTerm': pattern },
      { 'leadUtmSource.utmId': pattern },
      { 'leadUtmSource.ad': pattern },
      { 'leadUtmSource.adId': pattern },
      { 'leadUtmSource.adName': pattern },
      { 'leadUtmSource.campaignId': pattern },
      { 'leadUtmSource.campaignName': pattern },
      { 'leadUtmSource.campaignType': pattern },
      { 'assignedTo.name': pattern },
      { 'assignedTo.email': pattern },
      { 'salesProfile.requirements': pattern },
    ];
  }

  return filter;
}

export class MongooseFreshLeadRepository implements FreshLeadRepository {
  async save(lead: FreshLead): Promise<void> {
    await CrmFreshLeadModel.create(toPersistenceFreshLead(lead));
  }

  async update(lead: FreshLead): Promise<void> {
    const { _id, ...document } = toPersistenceFreshLead(lead);
    await CrmFreshLeadModel.updateOne({ _id }, { $set: document }).exec();
  }

  async findById(id: string): Promise<FreshLead | null> {
    const document = await CrmFreshLeadModel.findById(id).exec();
    return document ? toDomainFreshLead(document) : null;
  }

  async list(options: ListFreshLeadsOptions): Promise<PageResult<FreshLead>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      CrmFreshLeadModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      CrmFreshLeadModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map((document) => toDomainFreshLead(document)),
      total,
    };
  }

  async listUtmOptions(): Promise<FreshLeadUtmOptions> {
    const groupedFields = Object.fromEntries(
      LEAD_UTM_FIELDS.map((field) => [field, { $addToSet: `$leadUtmSource.${field}` }]),
    );
    const [row] = await CrmFreshLeadModel.aggregate<
      { _id: null } & Partial<Record<LeadUtmField, unknown[]>>
    >([{ $group: { _id: null, ...groupedFields } }]).exec();

    return Object.fromEntries(
      LEAD_UTM_FIELDS.map((field) => {
        const values = row?.[field];
        return [
          field,
          (Array.isArray(values) ? values : [])
            .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
            .sort((left, right) => left.localeCompare(right)),
        ];
      }),
    ) as FreshLeadUtmOptions;
  }
}
