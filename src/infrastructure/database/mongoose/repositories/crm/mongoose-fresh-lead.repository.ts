import type { FreshLead } from '../../../../../domain/entities/fresh-lead.entity.js';
import type { FreshLeadRepository } from '../../../../../domain/repositories/fresh-lead.repository.js';
import type { PageRequest, PageResult } from '../../../../../domain/repositories/pagination.js';
import { toDomainFreshLead, toPersistenceFreshLead } from '../../mappers/crm.mapper.js';
import { CrmFreshLeadModel } from '../../models/crm.models.js';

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

  async list(options: PageRequest): Promise<PageResult<FreshLead>> {
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      CrmFreshLeadModel.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      CrmFreshLeadModel.countDocuments().exec(),
    ]);

    return {
      items: documents.map((document) => toDomainFreshLead(document)),
      total,
    };
  }
}
