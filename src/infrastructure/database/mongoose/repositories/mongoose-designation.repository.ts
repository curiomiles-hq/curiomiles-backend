import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { Designation } from '../../../../domain/entities/designation.entity.js';
import type {
  DesignationRepository,
  ListDesignationsOptions,
} from '../../../../domain/repositories/designation.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainDesignation, toPersistenceDesignation } from '../mappers/access.mapper.js';
import { DesignationModel, type DesignationDocument } from '../models/access.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListDesignationsOptions): QueryFilter<DesignationDocument> {
  const filter: QueryFilter<DesignationDocument> = {};

  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { code: pattern }];
  }

  return filter;
}

export class MongooseDesignationRepository implements DesignationRepository {
  async save(designation: Designation): Promise<void> {
    try {
      await DesignationModel.create(toPersistenceDesignation(designation));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `Designation code "${designation.code}" already exists.`,
          'DESIGNATION_CODE_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(designation: Designation): Promise<void> {
    const persistence = toPersistenceDesignation(designation);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await DesignationModel.findByIdAndUpdate(
      designation.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(
        `Designation with id "${designation.id}" was not found.`,
        'DESIGNATION_NOT_FOUND',
      );
    }
  }

  async findById(id: string): Promise<Designation | null> {
    const document = await DesignationModel.findById(id).exec();
    return document ? toDomainDesignation(document) : null;
  }

  async findByCode(code: string): Promise<Designation | null> {
    const document = await DesignationModel.findOne({
      code: code.trim().toUpperCase(),
    }).exec();
    return document ? toDomainDesignation(document) : null;
  }

  async list(options: ListDesignationsOptions): Promise<PageResult<Designation>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      DesignationModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      DesignationModel.countDocuments(filter).exec(),
    ]);

    return { items: documents.map(toDomainDesignation), total };
  }
}
