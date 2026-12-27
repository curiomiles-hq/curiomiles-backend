import type { RequestHandler } from 'express';
import type {
  CreateDestinationCategoryUseCase,
  ListDestinationCategoriesUseCase,
  UpdateDestinationCategoryUseCase,
} from '../../../application/use-cases/destination-categories/destination-category.use-cases.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import {
  destinationCategoryBodySchema,
  destinationCategoryIdParamSchema,
  listDestinationCategoriesQuerySchema,
  updateDestinationCategoryBodySchema,
} from '../schemas/destination.schemas.js';

export class DestinationCategoryController {
  constructor(
    private readonly listCategories: ListDestinationCategoriesUseCase,
    private readonly createCategory: CreateDestinationCategoryUseCase,
    private readonly updateCategory: UpdateDestinationCategoryUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listDestinationCategoriesQuerySchema.parse(request.query);
    response.status(200).json(await this.listCategories.execute(query.includeInactive));
  };

  create: RequestHandler = async (request, response) => {
    const input = destinationCategoryBodySchema.parse(request.body);
    response.status(201).json({
      data: await this.createCategory.execute(input, getAuthenticatedUserId(request)),
    });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = destinationCategoryIdParamSchema.parse(request.params);
    const input = updateDestinationCategoryBodySchema.parse(request.body);
    response.status(200).json({
      data: await this.updateCategory.execute(id, input, getAuthenticatedUserId(request)),
    });
  };
}
