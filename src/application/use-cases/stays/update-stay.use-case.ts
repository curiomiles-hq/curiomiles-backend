import { NotFoundError } from '../../errors/application.error.js';
import type { StayDTO } from '../../dtos/stay.dto.js';
import { toStayDTO } from '../../mappers/stay.mapper.js';
import type { DestinationReferencePort } from '../../ports/destination-reference.port.js';
import {
  normalizeDestinationId,
  requireResolvedDestination,
  resolveDestinationReferenceMap,
} from '../../services/destination-reference-resolver.js';
import { resolveStayOptions } from '../../services/supply-option-validator.js';
import { Stay, type StayInput } from '../../../domain/entities/stay.entity.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';
import type { StayRepository } from '../../../domain/repositories/stay.repository.js';

export class UpdateStayUseCase {
  constructor(
    private readonly stays: StayRepository,
    private readonly options: SupplyOptionRepository,
    private readonly destinationReferences: DestinationReferencePort,
  ) {}

  async execute(id: string, input: StayInput): Promise<StayDTO> {
    const existing = await this.stays.findById(id);
    if (!existing) {
      throw new NotFoundError('Stay not found.', 'STAY_NOT_FOUND');
    }

    const destinationId =
      input.destinationId === undefined ? undefined : normalizeDestinationId(input.destinationId);
    const locationId =
      input.locationId === undefined ? undefined : normalizeDestinationId(input.locationId);
    const references = await resolveDestinationReferenceMap(this.destinationReferences, [
      destinationId,
      locationId,
    ]);
    const destinationRef = requireResolvedDestination(
      references,
      destinationId,
      'STAY_DESTINATION_INVALID',
      'Choose a valid destination.',
    );
    const locationRef = requireResolvedDestination(
      references,
      locationId,
      'STAY_LOCATION_INVALID',
      'Choose a valid location destination.',
    );

    const updated = Stay.update(existing.toProps(), {
      ...input,
      ...(destinationId !== undefined
        ? {
            destinationId: destinationRef?.id ?? null,
            destination: destinationRef?.name ?? input.destination,
          }
        : {}),
      ...(locationId !== undefined
        ? {
            locationId: locationRef?.id ?? null,
            location: locationRef?.name ?? input.location,
          }
        : {}),
    });
    const optionsById = await resolveStayOptions(this.options, updated.toProps());
    const saved = await this.stays.save(updated);
    return toStayDTO(saved, optionsById);
  }
}
