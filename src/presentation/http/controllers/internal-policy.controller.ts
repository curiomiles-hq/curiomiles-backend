import type { Request, Response } from 'express';

import type {
  CreateInternalGroupUseCase,
  DeactivateInternalGroupUseCase,
  GetInternalGroupUseCase,
  ListInternalGroupsUseCase,
  UpdateInternalGroupUseCase,
} from '../../../application/use-cases/internal-access/group.use-cases.js';
import type {
  CreateInternalRoleUseCase,
  DeactivateInternalRoleUseCase,
  GetInternalRoleUseCase,
  ListInternalRolesUseCase,
  ListPermissionCatalogUseCase,
  UpdateInternalRoleUseCase,
} from '../../../application/use-cases/internal-access/role.use-cases.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  createInternalGroupSchema,
  createInternalRoleSchema,
  listInternalGroupsQuerySchema,
  listInternalRolesQuerySchema,
  updateInternalGroupSchema,
  updateInternalRoleSchema,
} from '../schemas/internal-access.schemas.js';

export class InternalRoleController {
  constructor(
    private readonly listRoles: ListInternalRolesUseCase,
    private readonly getRole: GetInternalRoleUseCase,
    private readonly createRole: CreateInternalRoleUseCase,
    private readonly updateRole: UpdateInternalRoleUseCase,
    private readonly deactivateRole: DeactivateInternalRoleUseCase,
    private readonly listPermissions: ListPermissionCatalogUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listInternalRolesQuerySchema.parse(request.query);
    const result = await this.listRoles.execute({
      search: query.q,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const role = await this.getRole.execute(id);

    response.status(200).json({ data: role });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createInternalRoleSchema.parse(request.body);
    const role = await this.createRole.execute(input);

    response.status(201).json({ data: role });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateInternalRoleSchema.parse(request.body);
    const role = await this.updateRole.execute(id, input);

    response.status(200).json({ data: role });
  };

  deactivate = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deactivateRole.execute(id);

    response.status(204).send();
  };

  permissions = async (_request: Request, response: Response): Promise<void> => {
    const permissions = await this.listPermissions.execute();
    response.status(200).json({ data: permissions });
  };
}

export class InternalGroupController {
  constructor(
    private readonly listGroups: ListInternalGroupsUseCase,
    private readonly getGroup: GetInternalGroupUseCase,
    private readonly createGroup: CreateInternalGroupUseCase,
    private readonly updateGroup: UpdateInternalGroupUseCase,
    private readonly deactivateGroup: DeactivateInternalGroupUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listInternalGroupsQuerySchema.parse(request.query);
    const result = await this.listGroups.execute({
      search: query.q,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const group = await this.getGroup.execute(id);

    response.status(200).json({ data: group });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createInternalGroupSchema.parse(request.body);
    const group = await this.createGroup.execute(input);

    response.status(201).json({ data: group });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateInternalGroupSchema.parse(request.body);
    const group = await this.updateGroup.execute(id, input);

    response.status(200).json({ data: group });
  };

  deactivate = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    await this.deactivateGroup.execute(id);

    response.status(204).send();
  };
}
