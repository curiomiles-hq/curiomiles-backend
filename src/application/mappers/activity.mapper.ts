import type { ActivityDTO } from '../dtos/activity.dto.js';
import type { Activity } from '../../domain/entities/activity.entity.js';

export function toActivityDTO(activity: Activity): ActivityDTO {
  const props = activity.toProps();
  return {
    id: props.id,
    name: props.name,
    destination: props.destination,
    category: props.category,
    startLocation: props.startLocation,
    endLocation: props.endLocation,
    durationMinutes: props.durationMinutes,
    description: props.description,
    photos: props.photos,
  };
}
