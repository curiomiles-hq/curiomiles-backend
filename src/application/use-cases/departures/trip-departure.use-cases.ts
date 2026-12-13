import {
  TripBatch,
  TripCosting,
  type TripCostingLineInput,
} from '../../../domain/entities/trip-departure.entity.js';
import type { ServiceInventoryRepository } from '../../../domain/repositories/service-inventory.repository.js';
import type { TripBatchRepository } from '../../../domain/repositories/trip-batch.repository.js';
import type { TripCostingRepository } from '../../../domain/repositories/trip-costing.repository.js';
import type { TripRepository } from '../../../domain/repositories/trip.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { TripBatchDTO, TripCostingDTO } from '../../dtos/trip-departure.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toTripBatchDTO, toTripCostingDTO } from '../../mappers/trip-departure.mapper.js';

export interface UpdateTripCostingUseCaseInput {
  lines: TripCostingLineInput[];
}

export interface CreateTripBatchUseCaseInput {
  startDate: string;
  endDate: string;
  lines?: TripCostingLineInput[];
}

export interface UpdateTripBatchUseCaseInput {
  startDate?: string;
  endDate?: string;
  lines?: TripCostingLineInput[];
}

async function assertTripExists(trips: TripRepository, tripId: string): Promise<void> {
  const trip = await trips.findById(tripId);
  if (!trip) {
    throw new NotFoundError(`Trip with id "${tripId}" was not found.`, 'TRIP_NOT_FOUND');
  }
}

async function resolveLineInputs(
  lines: TripCostingLineInput[],
  services: ServiceInventoryRepository,
  idGenerator: IdGenerator,
): Promise<TripCostingLineInput[]> {
  return Promise.all(
    lines.map(async (line) => {
      const id = line.id?.trim() || idGenerator.generate();
      if (line.category !== 'transport') {
        return { ...line, id };
      }

      const vehicle = await services.findById(line.vehicleId);
      if (!vehicle || vehicle.type !== 'vehicle') {
        throw new ValidationError(
          `Vehicle "${line.vehicleId}" was not found in service inventory.`,
          'TRIP_COSTING_VEHICLE_NOT_FOUND',
        );
      }

      return {
        ...line,
        id,
        vehicleName: vehicle.name,
        label: line.label?.trim() || vehicle.name,
      };
    }),
  );
}

export class GetTripCostingUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly costings: TripCostingRepository,
  ) {}

  async execute(tripId: string): Promise<TripCostingDTO> {
    await assertTripExists(this.trips, tripId);
    const costing = await this.costings.findByTripId(tripId);
    return toTripCostingDTO(costing, tripId);
  }
}

export class UpdateTripCostingUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly costings: TripCostingRepository,
    private readonly services: ServiceInventoryRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(tripId: string, input: UpdateTripCostingUseCaseInput): Promise<TripCostingDTO> {
    await assertTripExists(this.trips, tripId);
    const lines = await resolveLineInputs(input.lines, this.services, this.idGenerator);
    const existing = await this.costings.findByTripId(tripId);

    if (existing) {
      const updated = existing.updateLines(lines);
      await this.costings.update(updated);
      return toTripCostingDTO(updated, tripId);
    }

    const costing = TripCosting.create({ tripId, lines });
    await this.costings.save(costing);
    return toTripCostingDTO(costing, tripId);
  }
}

export class ListTripBatchesUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly batches: TripBatchRepository,
  ) {}

  async execute(tripId: string): Promise<TripBatchDTO[]> {
    await assertTripExists(this.trips, tripId);
    const batches = await this.batches.listByTripId(tripId);
    return batches.map(toTripBatchDTO);
  }
}

export class CreateTripBatchUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly costings: TripCostingRepository,
    private readonly batches: TripBatchRepository,
    private readonly services: ServiceInventoryRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(tripId: string, input: CreateTripBatchUseCaseInput): Promise<TripBatchDTO> {
    await assertTripExists(this.trips, tripId);
    const generalCosting = await this.costings.findByTripId(tripId);
    const lines =
      input.lines !== undefined
        ? await resolveLineInputs(input.lines, this.services, this.idGenerator)
        : (generalCosting?.lines ?? []).map((line) => ({
            ...line,
            id: this.idGenerator.generate(),
          }));

    const batch = TripBatch.create({
      id: this.idGenerator.generate(),
      tripId,
      startDate: input.startDate,
      endDate: input.endDate,
      lines,
    });

    if (await this.batches.datesExist(tripId, batch.startDate, batch.endDate)) {
      throw new ConflictError(
        'A batch with these dates already exists for this trip.',
        'TRIP_BATCH_ALREADY_EXISTS',
      );
    }

    await this.batches.save(batch);
    return toTripBatchDTO(batch);
  }
}

export class UpdateTripBatchUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly batches: TripBatchRepository,
    private readonly services: ServiceInventoryRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(
    tripId: string,
    batchId: string,
    input: UpdateTripBatchUseCaseInput,
  ): Promise<TripBatchDTO> {
    await assertTripExists(this.trips, tripId);
    const batch = await this.batches.findById(batchId);
    if (!batch || batch.tripId !== tripId) {
      throw new NotFoundError(
        `Batch with id "${batchId}" was not found for this trip.`,
        'TRIP_BATCH_NOT_FOUND',
      );
    }

    const lines =
      input.lines !== undefined
        ? await resolveLineInputs(input.lines, this.services, this.idGenerator)
        : undefined;
    const updated = batch.updateDetails({
      startDate: input.startDate,
      endDate: input.endDate,
      lines,
    });

    const datesChanged = updated.startDate !== batch.startDate || updated.endDate !== batch.endDate;
    if (
      datesChanged &&
      (await this.batches.datesExist(tripId, updated.startDate, updated.endDate, batchId))
    ) {
      throw new ConflictError(
        'A batch with these dates already exists for this trip.',
        'TRIP_BATCH_ALREADY_EXISTS',
      );
    }

    await this.batches.update(updated);
    return toTripBatchDTO(updated);
  }
}

export class DeleteTripBatchUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly batches: TripBatchRepository,
  ) {}

  async execute(tripId: string, batchId: string): Promise<void> {
    await assertTripExists(this.trips, tripId);
    const batch = await this.batches.findById(batchId);
    if (!batch || batch.tripId !== tripId) {
      throw new NotFoundError(
        `Batch with id "${batchId}" was not found for this trip.`,
        'TRIP_BATCH_NOT_FOUND',
      );
    }
    await this.batches.deleteById(batchId);
  }
}

export class ReplicateTripCostingUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly costings: TripCostingRepository,
    private readonly batches: TripBatchRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(tripId: string): Promise<TripBatchDTO[]> {
    await assertTripExists(this.trips, tripId);
    const costing = await this.costings.findByTripId(tripId);
    if (!costing || costing.lines.length === 0) {
      throw new ValidationError(
        'Set general costing before replicating it to batches.',
        'TRIP_COSTING_REQUIRED',
      );
    }

    const batches = await this.batches.listByTripId(tripId);
    const now = new Date();
    const updatedBatches: TripBatch[] = [];

    for (const batch of batches) {
      const lines = costing.lines.map((line) => ({
        ...line,
        id: this.idGenerator.generate(),
      }));
      const updated = batch.updateDetails({ lines, now });
      await this.batches.update(updated);
      updatedBatches.push(updated);
    }

    return updatedBatches.map(toTripBatchDTO);
  }
}
