import type { TripCosting } from '../../../../domain/entities/trip-departure.entity.js';
import type { TripCostingRepository } from '../../../../domain/repositories/trip-costing.repository.js';
import { toDomainTripCosting, toPersistenceTripCosting } from '../mappers/trip-departure.mapper.js';
import { TripCostingModel } from '../models/trip-departure.models.js';

export class MongooseTripCostingRepository implements TripCostingRepository {
  async findByTripId(tripId: string): Promise<TripCosting | null> {
    const document = await TripCostingModel.findById(tripId).exec();
    return document ? toDomainTripCosting(document) : null;
  }

  async save(costing: TripCosting): Promise<void> {
    await TripCostingModel.create(toPersistenceTripCosting(costing));
  }

  async update(costing: TripCosting): Promise<void> {
    const { _id, ...document } = toPersistenceTripCosting(costing);
    await TripCostingModel.updateOne({ _id }, { $set: document }).exec();
  }
}
