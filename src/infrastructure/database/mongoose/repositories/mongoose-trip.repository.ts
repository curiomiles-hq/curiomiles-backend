import type { QueryFilter } from 'mongoose';

import { ConflictError } from '../../../../application/errors/application.error.js';
import type { Trip } from '../../../../domain/entities/trip.entity.js';
import type {
  ListTripsOptions,
  TripRepository,
} from '../../../../domain/repositories/trip.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toDomainTrip, toPersistenceTrip } from '../mappers/trip.mapper.js';
import { TripModel, type TripDocument } from '../models/trip.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(options: ListTripsOptions): QueryFilter<TripDocument> {
  const filter: QueryFilter<TripDocument> = {};

  if (options.lifecycle) {
    filter.lifecycle = options.lifecycle;
  }
  if (options.visibility) {
    filter.visibility = options.visibility;
  }
  if (options.search) {
    const pattern = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [
      { title: pattern },
      { slug: pattern },
      { tripCode: pattern },
      { 'destinations.name': pattern },
      { 'destinations.countryName': pattern },
    ];
  }

  return filter;
}

export class MongooseTripRepository implements TripRepository {
  async save(trip: Trip): Promise<void> {
    try {
      await TripModel.create(toPersistenceTrip(trip));
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'A trip with the same slug or trip code already exists.',
          'TRIP_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async update(trip: Trip): Promise<void> {
    const { _id, ...document } = toPersistenceTrip(trip);
    try {
      await TripModel.updateOne({ _id }, { $set: document }).exec();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          'A trip with the same slug or trip code already exists.',
          'TRIP_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Trip | null> {
    const document = await TripModel.findById(id).exec();
    return document ? toDomainTrip(document) : null;
  }

  async list(options: ListTripsOptions): Promise<PageResult<Trip>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      TripModel.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      TripModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map(toDomainTrip),
      total,
    };
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const filter: QueryFilter<TripDocument> = { slug };
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }
    return (await TripModel.exists(filter).exec()) !== null;
  }

  async tripCodeExists(tripCode: string, excludeId?: string): Promise<boolean> {
    const filter: QueryFilter<TripDocument> = { tripCode };
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }
    return (await TripModel.exists(filter).exec()) !== null;
  }
}
