import { Activity } from '../../../../domain/entities/activity.entity.js';

export interface ActivityRecord {
  id: string;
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
    id: record.id,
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
