import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { InternalRole } from '../../../../domain/entities/internal-role.entity.js';
import type {
  InternalRoleRepository,
  ListInternalRolesOptions,
} from '../../../../domain/repositories/internal-role.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainInternalRole, toPersistenceInternalRole } from '../mappers/access.mapper.js';
import { InternalRoleModel, type InternalRoleDocument } from '../models/access.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListInternalRolesOptions): QueryFilter<InternalRoleDocument> {
  const filter: QueryFilter<InternalRoleDocument> = {};

  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { code: pattern }];
  }

  return filter;
}

export class MongooseInternalRoleRepository implements InternalRoleRepository {
  async save(role: InternalRole): Promise<void> {
    try {
      await InternalRoleModel.create(toPersistenceInternalRole(role));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `Role code "${role.code}" already exists.`,
          'ROLE_CODE_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(role: InternalRole): Promise<void> {
    const persistence = toPersistenceInternalRole(role);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await InternalRoleModel.findByIdAndUpdate(
      role.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(`Role with id "${role.id}" was not found.`, 'ROLE_NOT_FOUND');
    }
  }

  async findById(id: string): Promise<InternalRole | null> {
    const document = await InternalRoleModel.findById(id).exec();
    return document ? toDomainInternalRole(document) : null;
  }

  async findByCode(code: string): Promise<InternalRole | null> {
    const document = await InternalRoleModel.findOne({
      code: code.trim().toUpperCase(),
    }).exec();
    return document ? toDomainInternalRole(document) : null;
  }

  async findByIds(ids: string[]): Promise<InternalRole[]> {
    if (ids.length === 0) {
      return [];
    }
    const documents = await InternalRoleModel.find({ _id: { $in: ids } }).exec();
    return documents.map(toDomainInternalRole);
  }

  async list(options: ListInternalRolesOptions): Promise<PageResult<InternalRole>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      InternalRoleModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      InternalRoleModel.countDocuments(filter).exec(),
    ]);

    return { items: documents.map(toDomainInternalRole), total };
  }
}
