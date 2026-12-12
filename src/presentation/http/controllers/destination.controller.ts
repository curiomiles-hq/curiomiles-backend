import type { Request, Response } from 'express';

import type { UpdateDestinationInput } from '../../../application/use-cases/destinations/update-destination.use-case.js';
import type { CreateDestinationUseCase } from '../../../application/use-cases/destinations/create-destination.use-case.js';
import type { DeleteDestinationUseCase } from '../../../application/use-cases/destinations/delete-destination.use-case.js';
import type { GetDestinationUseCase } from '../../../application/use-cases/destinations/get-destination.use-case.js';
import type { ListDestinationsUseCase } from '../../../application/use-cases/destinations/list-destinations.use-case.js';
import type { UpdateDestinationUseCase } from '../../../application/use-cases/destinations/update-destination.use-case.js';
import {
  createDestinationSchema,
  listDestinationsQuerySchema,
  updateDestinationSchema,
} from '../schemas/destination.schemas.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';

export class DestinationController {
  constructor(
    private readonly createDestination: CreateDestinationUseCase,
    private readonly getDestination: GetDestinationUseCase,
    private readonly listDestinations: ListDestinationsUseCase,
    private readonly updateDestination: UpdateDestinationUseCase,
    private readonly deleteDestination: DeleteDestinationUseCase,
  ) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createDestinationSchema.parse(request.body);
    const destination = await this.createDestination.execute(input);

    response.status(201).json({ data: destination });
  };

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listDestinationsQuerySchema.parse(request.query);
    const result = await this.listDestinations.execute({
      country: query.country,
      region: query.region,
      subregion: query.subregion,
      city: query.city,
      tag: query.tag,
      status: query.status,
      search: query.q,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const destination = await this.getDestination.execute(id);

    response.status(200).json({ data: destination });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateDestinationSchema.parse(request.body) as UpdateDestinationInput;
    const destination = await this.updateDestination.execute(id, input);

    response.status(200).json({ data: destination });
  };

  delete = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deleteDestination.execute(id);

    response.status(204).send();
  };
}
