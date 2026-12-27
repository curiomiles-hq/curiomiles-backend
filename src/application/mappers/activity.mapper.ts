import type { ActivityDTO } from '../dtos/activity.dto.js';
import type { SupplyOptionRefDTO } from '../dtos/supply-option.dto.js';
import type { Activity } from '../../domain/entities/activity.entity.js';
import type { SupplyOption } from '../../domain/entities/supply-option.entity.js';

export function toActivityDTO(
  activity: Activity,
  optionsById: Map<string, SupplyOption>,
): ActivityDTO {
  const props = activity.toProps();
  const category: SupplyOptionRefDTO = {
    id: props.categoryId,
    name: optionsById.get(props.categoryId)?.name ?? 'Unknown',
  };

  return {
    id: props.id,
    name: props.name,
    destinationId: props.destinationId,
    destination: props.destination,
    category,
    startLocationId: props.startLocationId,
    startLocation: props.startLocation,
    endLocationId: props.endLocationId,
    endLocation: props.endLocation,
    durationMinutes: props.durationMinutes,
    description: props.description,
    photos: props.photos,
  };
}
