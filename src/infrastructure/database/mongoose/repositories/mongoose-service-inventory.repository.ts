import type { QueryFilter } from 'mongoose';

import type { ServiceInventory } from '../../../../domain/entities/service-inventory.entity.js';
import type {
  ListServiceInventoryOptions,
  ServiceInventoryRepository,
} from '../../../../domain/repositories/service-inventory.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import {
  toDomainServiceInventory,
  toPersistenceServiceInventory,
} from '../mappers/service-inventory.mapper.js';
import {
  ServiceInventoryModel,
  type ServiceInventoryDocument,
} from '../models/service-inventory.models.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListServiceInventoryOptions): QueryFilter<ServiceInventoryDocument> {
  const filter: QueryFilter<ServiceInventoryDocument> = {};

  if (options.type) {
    filter.type = options.type;
  }
  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [
      { name: pattern },
      { supplierName: pattern },
      { 'destination.name': pattern },
      { 'destination.countryName': pattern },
      { 'stayDetails.propertyType': pattern },
      { 'transportDetails.mode': pattern },
      { 'vehicleDetails.model': pattern },
      { 'activityDetails.category': pattern },
    ];
  }

  return filter;
}

export class MongooseServiceInventoryRepository implements ServiceInventoryRepository {
  async save(service: ServiceInventory): Promise<void> {
    await ServiceInventoryModel.create(toPersistenceServiceInventory(service));
  }

  async update(service: ServiceInventory): Promise<void> {
    const { _id, ...document } = toPersistenceServiceInventory(service);
    await ServiceInventoryModel.updateOne({ _id }, { $set: document }).exec();
  }

  async findById(id: string): Promise<ServiceInventory | null> {
    const document = await ServiceInventoryModel.findById(id).exec();
    return document ? toDomainServiceInventory(document) : null;
  }

  async list(options: ListServiceInventoryOptions): Promise<PageResult<ServiceInventory>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      ServiceInventoryModel.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      ServiceInventoryModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map(toDomainServiceInventory),
      total,
    };
  }
}
