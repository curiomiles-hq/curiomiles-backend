import type { RequestHandler } from 'express';
import type { CreateDesignationUseCase } from '../../../application/use-cases/designations/create-designation.use-case.js';
import type { DeleteDesignationUseCase } from '../../../application/use-cases/designations/delete-designation.use-case.js';
import type { ListDesignationsUseCase } from '../../../application/use-cases/designations/list-designations.use-case.js';
import type { UpdateDesignationUseCase } from '../../../application/use-cases/designations/update-designation.use-case.js';
import { taxonomyIdParamSchema, taxonomyNameBodySchema } from '../schemas/access.schemas.js';

export class DesignationController {
  constructor(
    private readonly listDesignationsUseCase: ListDesignationsUseCase,
    private readonly createDesignationUseCase: CreateDesignationUseCase,
    private readonly updateDesignationUseCase: UpdateDesignationUseCase,
    private readonly deleteDesignationUseCase: DeleteDesignationUseCase,
  ) {}

  list: RequestHandler = async (_request, response) => {
    const designations = await this.listDesignationsUseCase.execute();
    response.status(200).json({ data: designations });
  };

  create: RequestHandler = async (request, response) => {
    const { name } = taxonomyNameBodySchema.parse(request.body);
    const designation = await this.createDesignationUseCase.execute(name);
    response.status(201).json({ data: designation });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = taxonomyIdParamSchema.parse(request.params);
    const { name } = taxonomyNameBodySchema.parse(request.body);
    const designation = await this.updateDesignationUseCase.execute(id, name);
    response.status(200).json({ data: designation });
  };

  remove: RequestHandler = async (request, response) => {
    const { id } = taxonomyIdParamSchema.parse(request.params);
    const result = await this.deleteDesignationUseCase.execute(id);
    response.status(200).json({ data: result });
  };
}
