import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { InternalGroup } from '../../../../domain/entities/internal-group.entity.js';
import type {
  InternalGroupRepository,
  ListInternalGroupsOptions,
} from '../../../../domain/repositories/internal-group.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainInternalGroup, toPersistenceInternalGroup } from '../mappers/access.mapper.js';
import { InternalGroupModel, type InternalGroupDocument } from '../models/access.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListInternalGroupsOptions): QueryFilter<InternalGroupDocument> {
  const filter: QueryFilter<InternalGroupDocument> = {};

  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { code: pattern }];
  }

  return filter;
}

export class MongooseInternalGroupRepository implements InternalGroupRepository {
  async save(group: InternalGroup): Promise<void> {
    try {
      await InternalGroupModel.create(toPersistenceInternalGroup(group));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `Group code "${group.code}" already exists.`,
          'GROUP_CODE_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(group: InternalGroup): Promise<void> {
    const persistence = toPersistenceInternalGroup(group);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await InternalGroupModel.findByIdAndUpdate(
      group.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(`Group with id "${group.id}" was not found.`, 'GROUP_NOT_FOUND');
    }
  }

  async findById(id: string): Promise<InternalGroup | null> {
    const document = await InternalGroupModel.findById(id).exec();
    return document ? toDomainInternalGroup(document) : null;
  }

  async findByCode(code: string): Promise<InternalGroup | null> {
    const document = await InternalGroupModel.findOne({
      code: code.trim().toUpperCase(),
    }).exec();
    return document ? toDomainInternalGroup(document) : null;
  }

  async findByIds(ids: string[]): Promise<InternalGroup[]> {
    if (ids.length === 0) {
      return [];
    }
    const documents = await InternalGroupModel.find({ _id: { $in: ids } }).exec();
    return documents.map(toDomainInternalGroup);
  }

  async list(options: ListInternalGroupsOptions): Promise<PageResult<InternalGroup>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      InternalGroupModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      InternalGroupModel.countDocuments(filter).exec(),
    ]);

    return { items: documents.map(toDomainInternalGroup), total };
  }
}
