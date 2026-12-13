import type { Model, QueryFilter } from 'mongoose';

import type { ServiceInventory } from '../../../../domain/entities/service-inventory.entity.js';
import type {
  ListServiceInventoryOptions,
  ServiceInventoryDestinationOption,
  ServiceInventoryRepository,
} from '../../../../domain/repositories/service-inventory.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import {
  toDomainServiceInventory,
  toPersistenceServiceInventory,
} from '../mappers/service-inventory.mapper.js';
import {
  serviceInventoryModelList,
  serviceInventoryModels,
  type ServiceInventoryDocument,
} from '../models/service-inventory.models.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListServiceInventoryOptions): QueryFilter<ServiceInventoryDocument> {
  const filter: QueryFilter<ServiceInventoryDocument> = {};
  const and: QueryFilter<ServiceInventoryDocument>[] = [];

  if (options.type) {
    filter.type = options.type;
  }
  if (options.status) {
    filter.status = options.status;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    and.push({
      $or: [
        { name: pattern },
        { supplierName: pattern },
        { 'destination.name': pattern },
        { 'destination.countryName': pattern },
        { 'stayDetails.propertyType': pattern },
        { 'vehicleDetails.model': pattern },
        { 'activityDetails.category': pattern },
      ],
    });
  }
  if (options.destinationId) {
    and.push({ 'destination.cityId': options.destinationId });
  }
  if (options.propertyType) {
    and.push({ 'stayDetails.propertyType': options.propertyType });
  }
  if (options.vehicleType) {
    and.push({ 'vehicleDetails.vehicleType': options.vehicleType });
  }
  if (options.activityCategory) {
    and.push({ 'activityDetails.category': options.activityCategory });
  }

  const imageClauses = [
    { 'stayDetails.images.0': { $exists: true } },
    { 'vehicleDetails.images.0': { $exists: true } },
    { 'activityDetails.images.0': { $exists: true } },
  ];
  if (options.media === 'with_media') {
    and.push({ $or: imageClauses });
  }
  if (options.media === 'without_media') {
    and.push({ $nor: imageClauses });
  }

  if (and.length) {
    filter.$and = and;
  }

  return filter;
}

function compareDocuments(a: ServiceInventoryDocument, b: ServiceInventoryDocument): number {
  const byUpdatedAt = b.updatedAt.getTime() - a.updatedAt.getTime();
  if (byUpdatedAt !== 0) {
    return byUpdatedAt;
  }
  if (a._id === b._id) {
    return 0;
  }
  return a._id < b._id ? 1 : -1;
}

export class MongooseServiceInventoryRepository implements ServiceInventoryRepository {
  async save(service: ServiceInventory): Promise<void> {
    await serviceInventoryModels[service.type].create(toPersistenceServiceInventory(service));
  }

  async update(service: ServiceInventory): Promise<void> {
    const { _id, ...document } = toPersistenceServiceInventory(service);
    await serviceInventoryModels[service.type].updateOne({ _id }, { $set: document }).exec();
  }

  async findById(id: string): Promise<ServiceInventory | null> {
    const documents = await Promise.all(
      serviceInventoryModelList.map((model) => model.findById(id).exec()),
    );
    const document = documents.find((item) => item !== null);
    return document ? toDomainServiceInventory(document) : null;
  }

  async list(options: ListServiceInventoryOptions): Promise<PageResult<ServiceInventory>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    if (options.type) {
      const model = serviceInventoryModels[options.type];
      const [documents, total] = await Promise.all([
        model.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(skip).limit(options.limit).exec(),
        model.countDocuments(filter).exec(),
      ]);

      return {
        items: documents.map(toDomainServiceInventory),
        total,
      };
    }

    const models: Array<Model<ServiceInventoryDocument>> = [...serviceInventoryModelList];
    const fetchLimit = skip + options.limit;
    const [documentsByModel, counts] = await Promise.all([
      Promise.all(
        models.map((model) =>
          model.find(filter).sort({ updatedAt: -1, _id: -1 }).limit(fetchLimit).exec(),
        ),
      ),
      Promise.all(models.map((model) => model.countDocuments(filter).exec())),
    ]);

    const documents = documentsByModel
      .flat()
      .sort(compareDocuments)
      .slice(skip, skip + options.limit);

    return {
      items: documents.map(toDomainServiceInventory),
      total: counts.reduce((sum, count) => sum + count, 0),
    };
  }

  async listDestinations(): Promise<ServiceInventoryDestinationOption[]> {
    const results = await Promise.all(
      serviceInventoryModelList.map((model) =>
        model
          .aggregate<{ _id: ServiceInventoryDestinationOption }>([
            { $match: { 'destination.cityId': { $exists: true, $nin: [null, ''] } } },
            {
              $group: {
                _id: {
                  cityId: '$destination.cityId',
                  name: '$destination.name',
                  countryName: '$destination.countryName',
                },
              },
            },
          ])
          .exec(),
      ),
    );

    const options = new Map<string, ServiceInventoryDestinationOption>();
    for (const rows of results) {
      for (const row of rows) {
        options.set(row._id.cityId, row._id);
      }
    }

    return [...options.values()].sort(
      (a, b) => a.name.localeCompare(b.name) || a.cityId.localeCompare(b.cityId),
    );
  }
}
