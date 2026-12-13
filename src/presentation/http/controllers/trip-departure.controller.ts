import type { Request, Response } from 'express';

import type {
  CreateTripBatchUseCase,
  DeleteTripBatchUseCase,
  GetTripCostingUseCase,
  ListTripBatchesUseCase,
  ReplicateTripCostingUseCase,
  UpdateTripBatchUseCase,
  UpdateTripCostingUseCase,
} from '../../../application/use-cases/departures/trip-departure.use-cases.js';
import {
  createTripBatchSchema,
  tripBatchParamsSchema,
  tripDepartureParamsSchema,
  updateTripBatchSchema,
  updateTripCostingSchema,
} from '../schemas/trip-departure.schemas.js';

export class TripDepartureController {
  constructor(
    private readonly getCostingUseCase: GetTripCostingUseCase,
    private readonly updateCostingUseCase: UpdateTripCostingUseCase,
    private readonly listBatchesUseCase: ListTripBatchesUseCase,
    private readonly createBatchUseCase: CreateTripBatchUseCase,
    private readonly updateBatchUseCase: UpdateTripBatchUseCase,
    private readonly deleteBatchUseCase: DeleteTripBatchUseCase,
    private readonly replicateCostingUseCase: ReplicateTripCostingUseCase,
  ) {}

  getCosting = async (request: Request, response: Response): Promise<void> => {
    const { tripId } = tripDepartureParamsSchema.parse(request.params);
    const costing = await this.getCostingUseCase.execute(tripId);

    response.status(200).json({ data: costing });
  };

  updateCosting = async (request: Request, response: Response): Promise<void> => {
    const { tripId } = tripDepartureParamsSchema.parse(request.params);
    const input = updateTripCostingSchema.parse(request.body);
    const costing = await this.updateCostingUseCase.execute(tripId, input);

    response.status(200).json({ data: costing });
  };

  listBatches = async (request: Request, response: Response): Promise<void> => {
    const { tripId } = tripDepartureParamsSchema.parse(request.params);
    const batches = await this.listBatchesUseCase.execute(tripId);

    response.status(200).json({ data: batches });
  };

  createBatch = async (request: Request, response: Response): Promise<void> => {
    const { tripId } = tripDepartureParamsSchema.parse(request.params);
    const input = createTripBatchSchema.parse(request.body);
    const batch = await this.createBatchUseCase.execute(tripId, input);

    response.status(201).json({ data: batch });
  };

  updateBatch = async (request: Request, response: Response): Promise<void> => {
    const { tripId, batchId } = tripBatchParamsSchema.parse(request.params);
    const input = updateTripBatchSchema.parse(request.body);
    const batch = await this.updateBatchUseCase.execute(tripId, batchId, input);

    response.status(200).json({ data: batch });
  };

  deleteBatch = async (request: Request, response: Response): Promise<void> => {
    const { tripId, batchId } = tripBatchParamsSchema.parse(request.params);
    await this.deleteBatchUseCase.execute(tripId, batchId);

    response.status(204).send();
  };

  replicateCosting = async (request: Request, response: Response): Promise<void> => {
    const { tripId } = tripDepartureParamsSchema.parse(request.params);
    const batches = await this.replicateCostingUseCase.execute(tripId);

    response.status(200).json({ data: batches });
  };
}
