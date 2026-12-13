import {
  TripBatch,
  TripCosting,
  type TripCostingLine,
} from '../../../../domain/entities/trip-departure.entity.js';
import type { TripBatchDocument, TripCostingDocument } from '../models/trip-departure.models.js';

function toDomainCostingLine(line: TripCostingLine): TripCostingLine {
  if (line.category === 'accommodation') {
    return {
      id: line.id,
      category: 'accommodation',
      label: line.label,
      sharing: line.sharing,
      costToUs: line.costToUs,
      baseCost: line.baseCost,
      slashedCost: line.slashedCost,
      cost: line.cost,
    };
  }
  return {
    id: line.id,
    category: 'transport',
    label: line.label,
    vehicleId: line.vehicleId,
    vehicleName: line.vehicleName,
    costToUs: line.costToUs,
    baseCost: line.baseCost,
    slashedCost: line.slashedCost,
    cost: line.cost,
  };
}

export function toDomainTripCosting(document: TripCostingDocument): TripCosting {
  return TripCosting.rehydrate({
    tripId: document._id,
    lines: (document.lines ?? []).map(toDomainCostingLine),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceTripCosting(costing: TripCosting): TripCostingDocument {
  const props = costing.toProps();
  return {
    _id: props.tripId,
    lines: props.lines,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}

export function toDomainTripBatch(document: TripBatchDocument): TripBatch {
  return TripBatch.rehydrate({
    id: document._id,
    tripId: document.tripId,
    startDate: document.startDate,
    endDate: document.endDate,
    lines: (document.lines ?? []).map(toDomainCostingLine),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceTripBatch(batch: TripBatch): TripBatchDocument {
  const props = batch.toProps();
  return {
    _id: props.id,
    tripId: props.tripId,
    startDate: props.startDate,
    endDate: props.endDate,
    lines: props.lines,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
