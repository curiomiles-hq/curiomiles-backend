import type { RequestHandler } from 'express';
import type {
  CreateDestinationUseCase,
  GetDestinationOverviewUseCase,
  GetDestinationUseCase,
  ListDestinationsUseCase,
  SearchDestinationsUseCase,
  TransitionDestinationUseCase,
  UpdateDestinationUseCase,
} from '../../../application/use-cases/destinations/destination.use-cases.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import {
  destinationIdParamSchema,
  listDestinationsQuerySchema,
  destinationBodySchema,
  updateDestinationBodySchema,
} from '../schemas/destination.schemas.js';

export class DestinationController {
  constructor(
    private readonly overview: GetDestinationOverviewUseCase,
    private readonly listDestinations: ListDestinationsUseCase,
    private readonly searchDestinations: SearchDestinationsUseCase,
    private readonly getDestination: GetDestinationUseCase,
    private readonly createDestination: CreateDestinationUseCase,
    private readonly updateDestination: UpdateDestinationUseCase,
    private readonly transitionDestination: TransitionDestinationUseCase,
  ) {}

  overviewHandler: RequestHandler = async (_request, response) => {
    response.status(200).json({ data: await this.overview.execute() });
  };

  list: RequestHandler = async (request, response) => {
    const query = listDestinationsQuerySchema.parse(request.query);
    response.status(200).json(await this.listDestinations.execute(query));
  };

  search: RequestHandler = async (request, response) => {
    const query = listDestinationsQuerySchema.parse(request.query);
    response.status(200).json(await this.searchDestinations.execute(query));
  };

  detail: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.getDestination.execute(id) });
  };

  create: RequestHandler = async (request, response) => {
    const input = destinationBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response.status(201).json({ data: await this.createDestination.execute(input, actorId) });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    const input = updateDestinationBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response.status(200).json({ data: await this.updateDestination.execute(id, input, actorId) });
  };

  submitReview: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    response.status(200).json({
      data: await this.transitionDestination.submitForReview(id, getAuthenticatedUserId(request)),
    });
  };

  verify: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    response.status(200).json({
      data: await this.transitionDestination.verify(id, getAuthenticatedUserId(request)),
    });
  };

  publish: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    response.status(200).json({
      data: await this.transitionDestination.publish(id, getAuthenticatedUserId(request)),
    });
  };

  archive: RequestHandler = async (request, response) => {
    const { id } = destinationIdParamSchema.parse(request.params);
    response.status(200).json({
      data: await this.transitionDestination.archive(id, getAuthenticatedUserId(request)),
    });
  };
}
