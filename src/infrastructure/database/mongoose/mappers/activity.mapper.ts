import { Activity } from '../../../../domain/entities/activity.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface ActivityRecord {
  _id: MongooseId;
  name: string;
  destinationId?: string | null;
  destination: string;
  categoryId?: string;
  startLocationId?: string | null;
  startLocation: string;
  endLocationId?: string | null;
  endLocation: string;
  durationMinutes: number;
  description?: string;
  photos?: string[];
}

export function toActivityEntity(record: ActivityRecord): Activity {
  return Activity.restore({
    id: toIdString(record._id),
    name: record.name,
    destinationId: record.destinationId ?? null,
    destination: record.destination,
    categoryId: record.categoryId ?? '',
    startLocationId: record.startLocationId ?? null,
    startLocation: record.startLocation,
    endLocationId: record.endLocationId ?? null,
    endLocation: record.endLocation,
    durationMinutes: record.durationMinutes,
    description: record.description ?? '',
    photos: record.photos ?? [],
  });
}
