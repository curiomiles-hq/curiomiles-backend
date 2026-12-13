import type { TripBatch, TripCosting } from '../../domain/entities/trip-departure.entity.js';
import type { TripBatchDTO, TripCostingDTO } from '../dtos/trip-departure.dto.js';

export function toTripCostingDTO(costing: TripCosting | null, tripId: string): TripCostingDTO {
  if (!costing) {
    return { tripId, lines: [], updatedAt: null };
  }
  return {
    tripId: costing.tripId,
    lines: costing.lines,
    updatedAt: costing.updatedAt.toISOString(),
  };
}

export function toTripBatchDTO(batch: TripBatch): TripBatchDTO {
  return {
    id: batch.id,
    tripId: batch.tripId,
    startDate: batch.startDate,
    endDate: batch.endDate,
    lines: batch.lines,
    createdAt: batch.createdAt.toISOString(),
    updatedAt: batch.updatedAt.toISOString(),
  };
}
