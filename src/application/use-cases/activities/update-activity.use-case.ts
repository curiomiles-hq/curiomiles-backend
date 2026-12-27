import { NotFoundError } from '../../errors/application.error.js';
import type { ActivityDTO } from '../../dtos/activity.dto.js';
import { toActivityDTO } from '../../mappers/activity.mapper.js';
import type { DestinationReferencePort } from '../../ports/destination-reference.port.js';
import {
  normalizeDestinationId,
  requireResolvedDestination,
  resolveDestinationReferenceMap,
} from '../../services/destination-reference-resolver.js';
import { resolveActivityOptions } from '../../services/supply-option-validator.js';
import { Activity, type ActivityInput } from '../../../domain/entities/activity.entity.js';
import type { ActivityRepository } from '../../../domain/repositories/activity.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export class UpdateActivityUseCase {
  constructor(
    private readonly activities: ActivityRepository,
    private readonly options: SupplyOptionRepository,
    private readonly destinationReferences: DestinationReferencePort,
  ) {}

  async execute(id: string, input: ActivityInput): Promise<ActivityDTO> {
    const existing = await this.activities.findById(id);
    if (!existing) {
      throw new NotFoundError('Activity not found.', 'ACTIVITY_NOT_FOUND');
    }

    const destinationId =
      input.destinationId === undefined ? undefined : normalizeDestinationId(input.destinationId);
    const startLocationId =
      input.startLocationId === undefined
        ? undefined
        : normalizeDestinationId(input.startLocationId);
    const endLocationId =
      input.endLocationId === undefined ? undefined : normalizeDestinationId(input.endLocationId);
    const references = await resolveDestinationReferenceMap(this.destinationReferences, [
      destinationId,
      startLocationId,
      endLocationId,
    ]);
    const destinationRef = requireResolvedDestination(
      references,
      destinationId,
      'ACTIVITY_DESTINATION_INVALID',
      'Choose a valid destination.',
    );
    const startRef = requireResolvedDestination(
      references,
      startLocationId,
      'ACTIVITY_START_LOCATION_INVALID',
      'Choose a valid start location destination.',
    );
    const endRef = requireResolvedDestination(
      references,
      endLocationId,
      'ACTIVITY_END_LOCATION_INVALID',
      'Choose a valid end location destination.',
    );

    const updated = Activity.update(existing.toProps(), {
      ...input,
      ...(destinationId !== undefined
        ? {
            destinationId: destinationRef?.id ?? null,
            destination: destinationRef?.name ?? input.destination,
          }
        : {}),
      ...(startLocationId !== undefined
        ? {
            startLocationId: startRef?.id ?? null,
            startLocation: startRef?.name ?? input.startLocation,
          }
        : {}),
      ...(endLocationId !== undefined
        ? {
            endLocationId: endRef?.id ?? null,
            endLocation: endRef?.name ?? input.endLocation,
          }
        : {}),
    });
    const optionsById = await resolveActivityOptions(this.options, updated.toProps());
    const saved = await this.activities.save(updated);
    return toActivityDTO(saved, optionsById);
  }
}
