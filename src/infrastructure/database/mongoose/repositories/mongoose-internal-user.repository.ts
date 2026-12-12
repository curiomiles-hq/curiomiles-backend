import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { InternalUser } from '../../../../domain/entities/internal-user.entity.js';
import type {
  InternalUserFilters,
  InternalUserRepository,
} from '../../../../domain/repositories/internal-user.repository.js';
import type { PageRequest, PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainInternalUser, toPersistenceInternalUser } from '../mappers/access.mapper.js';
import { InternalUserModel, type InternalUserDocument } from '../models/access.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(filters: InternalUserFilters): QueryFilter<InternalUserDocument> {
  const filter: QueryFilter<InternalUserDocument> = {};

  if (filters.departmentId) {
    filter.departmentId = filters.departmentId;
  }
  if (filters.designationId) {
    filter.designationId = filters.designationId;
  }
  if (filters.roleId) {
    filter.roleIds = filters.roleId;
  }
  if (filters.groupId) {
    filter.groupIds = filters.groupId;
  }
  if (filters.status) {
    filter.status = filters.status;
  }
  if (filters.search) {
    const pattern = { $regex: escapeRegex(filters.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  return filter;
}

export class MongooseInternalUserRepository implements InternalUserRepository {
  async save(user: InternalUser): Promise<void> {
    try {
      await InternalUserModel.create(toPersistenceInternalUser(user));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `An internal user with email "${user.email}" already exists.`,
          'INTERNAL_USER_EMAIL_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(user: InternalUser): Promise<void> {
    const persistence = toPersistenceInternalUser(user);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await InternalUserModel.findByIdAndUpdate(
      user.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(
        `Internal user with id "${user.id}" was not found.`,
        'INTERNAL_USER_NOT_FOUND',
      );
    }
  }

  async findById(id: string): Promise<InternalUser | null> {
    const document = await InternalUserModel.findById(id).exec();
    return document ? toDomainInternalUser(document) : null;
  }

  async findByEmail(email: string): Promise<InternalUser | null> {
    const document = await InternalUserModel.findOne({
      email: email.trim().toLowerCase(),
    }).exec();
    return document ? toDomainInternalUser(document) : null;
  }

  async list(filters: InternalUserFilters, page: PageRequest): Promise<PageResult<InternalUser>> {
    const filter = buildFilter(filters);
    const skip = (page.page - 1) * page.limit;

    const [documents, total] = await Promise.all([
      InternalUserModel.find(filter).sort({ name: 1, _id: 1 }).skip(skip).limit(page.limit).exec(),
      InternalUserModel.countDocuments(filter).exec(),
    ]);

    return { items: documents.map(toDomainInternalUser), total };
  }
}
