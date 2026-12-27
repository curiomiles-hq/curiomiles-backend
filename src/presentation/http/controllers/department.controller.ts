import type { RequestHandler } from 'express';
import type { CreateDepartmentUseCase } from '../../../application/use-cases/departments/create-department.use-case.js';
import type { DeleteDepartmentUseCase } from '../../../application/use-cases/departments/delete-department.use-case.js';
import type { ListDepartmentsUseCase } from '../../../application/use-cases/departments/list-departments.use-case.js';
import type { UpdateDepartmentUseCase } from '../../../application/use-cases/departments/update-department.use-case.js';
import { taxonomyIdParamSchema, taxonomyNameBodySchema } from '../schemas/access.schemas.js';

export class DepartmentController {
  constructor(
    private readonly listDepartmentsUseCase: ListDepartmentsUseCase,
    private readonly createDepartmentUseCase: CreateDepartmentUseCase,
    private readonly updateDepartmentUseCase: UpdateDepartmentUseCase,
    private readonly deleteDepartmentUseCase: DeleteDepartmentUseCase,
  ) {}

  list: RequestHandler = async (_request, response) => {
    const departments = await this.listDepartmentsUseCase.execute();
    response.status(200).json({ data: departments });
  };

  create: RequestHandler = async (request, response) => {
    const { name } = taxonomyNameBodySchema.parse(request.body);
    const department = await this.createDepartmentUseCase.execute(name);
    response.status(201).json({ data: department });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = taxonomyIdParamSchema.parse(request.params);
    const { name } = taxonomyNameBodySchema.parse(request.body);
    const department = await this.updateDepartmentUseCase.execute(id, name);
    response.status(200).json({ data: department });
  };

  remove: RequestHandler = async (request, response) => {
    const { id } = taxonomyIdParamSchema.parse(request.params);
    const result = await this.deleteDepartmentUseCase.execute(id);
    response.status(200).json({ data: result });
  };
}
