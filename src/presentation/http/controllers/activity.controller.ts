import type { RequestHandler } from 'express';
import type { CreateActivityUseCase } from '../../../application/use-cases/activities/create-activity.use-case.js';
import type { ListActivitiesUseCase } from '../../../application/use-cases/activities/list-activities.use-case.js';
import type { UpdateActivityUseCase } from '../../../application/use-cases/activities/update-activity.use-case.js';
import {
  activityBodySchema,
  activityIdParamSchema,
  listActivitiesQuerySchema,
} from '../schemas/activity.schemas.js';

export class ActivityController {
  constructor(
    private readonly listActivitiesUseCase: ListActivitiesUseCase,
    private readonly createActivityUseCase: CreateActivityUseCase,
    private readonly updateActivityUseCase: UpdateActivityUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listActivitiesQuerySchema.parse(request.query);
    const result = await this.listActivitiesUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  create: RequestHandler = async (request, response) => {
    const input = activityBodySchema.parse(request.body);
    const activity = await this.createActivityUseCase.execute(input);
    response.status(201).json({ data: activity });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = activityIdParamSchema.parse(request.params);
    const input = activityBodySchema.parse(request.body);
    const activity = await this.updateActivityUseCase.execute(id, input);
    response.status(200).json({ data: activity });
  };
}
