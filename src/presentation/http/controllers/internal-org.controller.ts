import type { Request, Response } from 'express';

import type {
  CreateDepartmentUseCase,
  DeactivateDepartmentUseCase,
  GetDepartmentUseCase,
  ListDepartmentsUseCase,
  UpdateDepartmentUseCase,
} from '../../../application/use-cases/internal-access/department.use-cases.js';
import type {
  CreateDesignationUseCase,
  DeactivateDesignationUseCase,
  GetDesignationUseCase,
  ListDesignationsUseCase,
  UpdateDesignationUseCase,
} from '../../../application/use-cases/internal-access/designation.use-cases.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  createDepartmentSchema,
  createDesignationSchema,
  listDepartmentsQuerySchema,
  listDesignationsQuerySchema,
  updateDepartmentSchema,
  updateDesignationSchema,
} from '../schemas/internal-access.schemas.js';

export class DepartmentController {
  constructor(
    private readonly listDepartments: ListDepartmentsUseCase,
    private readonly getDepartment: GetDepartmentUseCase,
    private readonly createDepartment: CreateDepartmentUseCase,
    private readonly updateDepartment: UpdateDepartmentUseCase,
    private readonly deactivateDepartment: DeactivateDepartmentUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listDepartmentsQuerySchema.parse(request.query);
    const result = await this.listDepartments.execute({
      search: query.q,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const department = await this.getDepartment.execute(id);

    response.status(200).json({ data: department });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createDepartmentSchema.parse(request.body);
    const department = await this.createDepartment.execute(input);

    response.status(201).json({ data: department });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateDepartmentSchema.parse(request.body);
    const department = await this.updateDepartment.execute(id, input);

    response.status(200).json({ data: department });
  };

  deactivate = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deactivateDepartment.execute(id);

    response.status(204).send();
  };
}

export class DesignationController {
  constructor(
    private readonly listDesignations: ListDesignationsUseCase,
    private readonly getDesignation: GetDesignationUseCase,
    private readonly createDesignation: CreateDesignationUseCase,
    private readonly updateDesignation: UpdateDesignationUseCase,
    private readonly deactivateDesignation: DeactivateDesignationUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listDesignationsQuerySchema.parse(request.query);
    const result = await this.listDesignations.execute({
      search: query.q,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const designation = await this.getDesignation.execute(id);

    response.status(200).json({ data: designation });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createDesignationSchema.parse(request.body);
    const designation = await this.createDesignation.execute(input);

    response.status(201).json({ data: designation });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateDesignationSchema.parse(request.body);
    const designation = await this.updateDesignation.execute(id, input);

    response.status(200).json({ data: designation });
  };

  deactivate = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deactivateDesignation.execute(id);

    response.status(204).send();
  };
}
