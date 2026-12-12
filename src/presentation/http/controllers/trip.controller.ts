import type { Request, Response } from 'express';

import type {
  CreateTripUseCase,
  GetTripUseCase,
  ListTripsUseCase,
  UpdateTripUseCase,
} from '../../../application/use-cases/trips/trip.use-cases.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  createTripSchema,
  listTripsQuerySchema,
  updateTripSchema,
} from '../schemas/trip.schemas.js';

export class TripController {
  constructor(
    private readonly listTripsUseCase: ListTripsUseCase,
    private readonly getTripUseCase: GetTripUseCase,
    private readonly createTripUseCase: CreateTripUseCase,
    private readonly updateTripUseCase: UpdateTripUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listTripsQuerySchema.parse(request.query);
    const result = await this.listTripsUseCase.execute({
      search: query.q,
      lifecycle: query.lifecycle,
      visibility: query.visibility,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const trip = await this.getTripUseCase.execute(id);

    response.status(200).json({ data: trip });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createTripSchema.parse(request.body);
    const trip = await this.createTripUseCase.execute(input);

    response.status(201).json({ data: trip });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateTripSchema.parse(request.body);
    const trip = await this.updateTripUseCase.execute(id, input);

    response.status(200).json({ data: trip });
  };
}
