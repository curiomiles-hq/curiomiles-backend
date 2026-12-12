import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { Department } from '../../../../domain/entities/department.entity.js';
import type {
  DepartmentRepository,
  ListDepartmentsOptions,
} from '../../../../domain/repositories/department.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainDepartment, toPersistenceDepartment } from '../mappers/access.mapper.js';
import { DepartmentModel, type DepartmentDocument } from '../models/access.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListDepartmentsOptions): QueryFilter<DepartmentDocument> {
  const filter: QueryFilter<DepartmentDocument> = {};

  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { code: pattern }];
  }

  return filter;
}

export class MongooseDepartmentRepository implements DepartmentRepository {
  async save(department: Department): Promise<void> {
    try {
      await DepartmentModel.create(toPersistenceDepartment(department));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `Department code "${department.code}" already exists.`,
          'DEPARTMENT_CODE_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(department: Department): Promise<void> {
    const persistence = toPersistenceDepartment(department);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await DepartmentModel.findByIdAndUpdate(
      department.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(
        `Department with id "${department.id}" was not found.`,
        'DEPARTMENT_NOT_FOUND',
      );
    }
  }

  async findById(id: string): Promise<Department | null> {
    const document = await DepartmentModel.findById(id).exec();
    return document ? toDomainDepartment(document) : null;
  }

  async findByCode(code: string): Promise<Department | null> {
    const document = await DepartmentModel.findOne({
      code: code.trim().toUpperCase(),
    }).exec();
    return document ? toDomainDepartment(document) : null;
  }

  async list(options: ListDepartmentsOptions): Promise<PageResult<Department>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      DepartmentModel.find(filter).sort({ name: 1, _id: 1 }).skip(skip).limit(options.limit).exec(),
      DepartmentModel.countDocuments(filter).exec(),
    ]);

    return { items: documents.map(toDomainDepartment), total };
  }
}
