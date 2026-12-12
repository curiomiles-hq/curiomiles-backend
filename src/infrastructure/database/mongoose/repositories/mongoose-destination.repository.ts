import type { QueryFilter } from 'mongoose';

import { ConflictError, NotFoundError } from '../../../../application/errors/application.error.js';
import type { Destination } from '../../../../domain/entities/destination.entity.js';
import type {
  DestinationFilters,
  DestinationRepository,
} from '../../../../domain/repositories/destination.repository.js';
import type { PageRequest, PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainDestination, toPersistenceDestination } from '../mappers/destination.mapper.js';
import { DestinationModel, type DestinationDocument } from '../models/destination.model.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(filters: DestinationFilters): QueryFilter<DestinationDocument> {
  const filter: QueryFilter<DestinationDocument> = {};

  if (filters.countryId) {
    filter.countryId = filters.countryId;
  }
  if (filters.regionId) {
    filter.regionId = filters.regionId;
  }
  if (filters.subregionId) {
    filter.subregionId = filters.subregionId;
  }
  if (filters.cityId) {
    filter.cityId = filters.cityId;
  }
  if (filters.tag) {
    filter.tags = filters.tag.trim().toLowerCase();
  }
  if (filters.status) {
    filter.status = filters.status;
  }
  if (filters.search) {
    const pattern = { $regex: escapeRegex(filters.search), $options: 'i' };
    filter.$or = [{ name: pattern }, { slug: pattern }];
  }

  return filter;
}

export class MongooseDestinationRepository implements DestinationRepository {
  async save(destination: Destination): Promise<void> {
    try {
      await DestinationModel.create(toPersistenceDestination(destination));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `A destination with slug "${destination.slug}" already exists.`,
          'DESTINATION_SLUG_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(destination: Destination): Promise<void> {
    const persistence = toPersistenceDestination(destination);
    const updates: Record<string, unknown> = { ...persistence };
    delete updates._id;
    delete updates.createdAt;

    const updated = await DestinationModel.findByIdAndUpdate(
      destination.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true },
    ).exec();

    if (!updated) {
      throw new NotFoundError(
        `Destination with id "${destination.id}" was not found.`,
        'DESTINATION_NOT_FOUND',
      );
    }
  }

  async findById(id: string): Promise<Destination | null> {
    const document = await DestinationModel.findById(id).exec();
    return document ? toDomainDestination(document) : null;
  }

  async findBySlug(slug: string): Promise<Destination | null> {
    const document = await DestinationModel.findOne({ slug }).exec();
    return document ? toDomainDestination(document) : null;
  }

  async list(filters: DestinationFilters, page: PageRequest): Promise<PageResult<Destination>> {
    const filter = buildFilter(filters);
    const skip = (page.page - 1) * page.limit;

    const [documents, total] = await Promise.all([
      DestinationModel.find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip(skip)
        .limit(page.limit)
        .exec(),
      DestinationModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map(toDomainDestination),
      total,
    };
  }

  async delete(id: string): Promise<boolean> {
    const result = await DestinationModel.deleteOne({ _id: id }).exec();
    return result.deletedCount > 0;
  }
}
