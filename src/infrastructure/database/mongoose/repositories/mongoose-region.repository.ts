import type { QueryFilter } from 'mongoose';

import { ConflictError } from '../../../../application/errors/application.error.js';
import type { Region } from '../../../../domain/models/reference-data.js';
import type {
  ListRegionsOptions,
  RegionRepository,
} from '../../../../domain/repositories/region.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toRegion } from '../mappers/reference.mapper.js';
import {
  CustomRegionModel,
  RegionReferenceModel,
  type RegionDocument,
} from '../models/reference.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

export class MongooseRegionRepository implements RegionRepository {
  async list(options: ListRegionsOptions): Promise<PageResult<Region>> {
    const filter: QueryFilter<RegionDocument> = {};

    if (options.type) {
      filter.type = options.type;
    }
    if (options.search) {
      filter.name = { $regex: escapeRegex(options.search), $options: 'i' };
    }

    const [referenceDocuments, customDocuments] = await Promise.all([
      RegionReferenceModel.find(filter).exec(),
      CustomRegionModel.find(filter).exec(),
    ]);

    const items = [
      ...referenceDocuments.map((document) => toRegion(document, 'reference')),
      ...customDocuments.map((document) => toRegion(document, 'custom')),
    ].sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));

    const start = (options.page - 1) * options.limit;

    return {
      items: items.slice(start, start + options.limit),
      total: items.length,
    };
  }

  async findById(id: string): Promise<Region | null> {
    const [reference, custom] = await Promise.all([
      RegionReferenceModel.findById(id).exec(),
      CustomRegionModel.findById(id).exec(),
    ]);

    if (reference) {
      return toRegion(reference, 'reference');
    }
    if (custom) {
      return toRegion(custom, 'custom');
    }

    return null;
  }

  async exists(id: string): Promise<boolean> {
    const [reference, custom] = await Promise.all([
      RegionReferenceModel.exists({ _id: id }),
      CustomRegionModel.exists({ _id: id }),
    ]);

    return reference !== null || custom !== null;
  }

  async create(region: Region): Promise<void> {
    try {
      await CustomRegionModel.create({
        _id: region.id,
        name: region.name,
        type: region.type,
        parent: region.parent,
        lat: region.lat,
        lng: region.lng,
        countryCount: region.countryCount,
        createdAt: new Date(),
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `A custom region with id "${region.id}" already exists.`,
          'REGION_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }
}
