import type { Request, Response } from 'express';

import type {
  CreateServiceInventoryUseCase,
  GetServiceInventoryUseCase,
  ListServiceInventoryDestinationsUseCase,
  ListServiceInventoryUseCase,
  UpdateServiceInventoryUseCase,
} from '../../../application/use-cases/services/service-inventory.use-cases.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  createServiceInventorySchema,
  listServiceInventoryQuerySchema,
  updateServiceInventorySchema,
} from '../schemas/service-inventory.schemas.js';

export class ServiceInventoryController {
  constructor(
    private readonly listServices: ListServiceInventoryUseCase,
    private readonly listDestinationOptions: ListServiceInventoryDestinationsUseCase,
    private readonly getService: GetServiceInventoryUseCase,
    private readonly createService: CreateServiceInventoryUseCase,
    private readonly updateService: UpdateServiceInventoryUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listServiceInventoryQuerySchema.parse(request.query);
    const result = await this.listServices.execute({
      search: query.q,
      type: query.type,
      status: query.status,
      destinationId: query.destinationId,
      propertyType: query.propertyType,
      vehicleType: query.vehicleType,
      activityCategory: query.activityCategory,
      media: query.media,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  listDestinations = async (_request: Request, response: Response): Promise<void> => {
    const destinations = await this.listDestinationOptions.execute();

    response.status(200).json({ data: destinations });
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const service = await this.getService.execute(id);

    response.status(200).json({ data: service });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createServiceInventorySchema.parse(request.body);
    const service = await this.createService.execute(input);

    response.status(201).json({ data: service });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateServiceInventorySchema.parse(request.body);
    const service = await this.updateService.execute(id, input);

    response.status(200).json({ data: service });
  };
}
