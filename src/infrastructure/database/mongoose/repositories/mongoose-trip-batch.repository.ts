import type { TripBatch } from '../../../../domain/entities/trip-departure.entity.js';
import type { TripBatchRepository } from '../../../../domain/repositories/trip-batch.repository.js';
import { toDomainTripBatch, toPersistenceTripBatch } from '../mappers/trip-departure.mapper.js';
import { TripBatchModel } from '../models/trip-departure.models.js';

export class MongooseTripBatchRepository implements TripBatchRepository {
  async save(batch: TripBatch): Promise<void> {
    await TripBatchModel.create(toPersistenceTripBatch(batch));
  }

  async update(batch: TripBatch): Promise<void> {
    const { _id, ...document } = toPersistenceTripBatch(batch);
    await TripBatchModel.updateOne({ _id }, { $set: document }).exec();
  }

  async findById(id: string): Promise<TripBatch | null> {
    const document = await TripBatchModel.findById(id).exec();
    return document ? toDomainTripBatch(document) : null;
  }

  async listByTripId(tripId: string): Promise<TripBatch[]> {
    const documents = await TripBatchModel.find({ tripId }).sort({ startDate: 1, _id: 1 }).exec();
    return documents.map(toDomainTripBatch);
  }

  async deleteById(id: string): Promise<void> {
    await TripBatchModel.deleteOne({ _id: id }).exec();
  }

  async datesExist(
    tripId: string,
    startDate: string,
    endDate: string,
    excludeId?: string,
  ): Promise<boolean> {
    const query: Record<string, unknown> = { tripId, startDate, endDate };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    return (await TripBatchModel.countDocuments(query).exec()) > 0;
  }
}
