import type { Opportunity } from '../../../../../domain/entities/opportunity.entity.js';
import type { OpportunityRepository } from '../../../../../domain/repositories/opportunity.repository.js';
import type { PageRequest, PageResult } from '../../../../../domain/repositories/pagination.js';
import { toDomainOpportunity, toPersistenceOpportunity } from '../../mappers/crm.mapper.js';
import { CrmOpportunityModel } from '../../models/crm.models.js';

export class MongooseOpportunityRepository implements OpportunityRepository {
  async save(opportunity: Opportunity): Promise<void> {
    await CrmOpportunityModel.create(toPersistenceOpportunity(opportunity));
  }

  async list(options: PageRequest): Promise<PageResult<Opportunity>> {
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      CrmOpportunityModel.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      CrmOpportunityModel.countDocuments().exec(),
    ]);

    return {
      items: documents.map((document) => toDomainOpportunity(document)),
      total,
    };
  }
}
