import { Activity } from '../../../../domain/entities/activity.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface ActivityRecord {
  _id: MongooseId;
  name: string;
  destination: string;
  categoryId?: string;
  startLocation: string;
  endLocation: string;
  durationMinutes: number;
  description?: string;
  photos?: string[];
}

export function toActivityEntity(record: ActivityRecord): Activity {
  return Activity.restore({
    id: toIdString(record._id),
    name: record.name,
    destination: record.destination,
    categoryId: record.categoryId ?? '',
    startLocation: record.startLocation,
    endLocation: record.endLocation,
    durationMinutes: record.durationMinutes,
    description: record.description ?? '',
    photos: record.photos ?? [],
  });
}
