import type { Request, Response } from 'express';

import type {
  CreateInternalUserUseCase,
  DeactivateInternalUserUseCase,
  GetInternalUserUseCase,
  ListInternalUsersUseCase,
  ResetInternalUserPasswordUseCase,
  UpdateInternalUserUseCase,
} from '../../../application/use-cases/internal-access/internal-user.use-cases.js';
import { getInternalPrincipal } from '../middlewares/internal-auth.middleware.js';
import { idParamsSchema } from '../schemas/reference.schemas.js';
import {
  createInternalUserSchema,
  listInternalUsersQuerySchema,
  resetInternalUserPasswordSchema,
  updateInternalUserSchema,
} from '../schemas/internal-access.schemas.js';

export class InternalUserController {
  constructor(
    private readonly listUsers: ListInternalUsersUseCase,
    private readonly getUser: GetInternalUserUseCase,
    private readonly createUser: CreateInternalUserUseCase,
    private readonly updateUser: UpdateInternalUserUseCase,
    private readonly resetPasswordUseCase: ResetInternalUserPasswordUseCase,
    private readonly deactivateUser: DeactivateInternalUserUseCase,
  ) {}

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listInternalUsersQuerySchema.parse(request.query);
    const result = await this.listUsers.execute({
      search: query.q,
      department: query.department,
      designation: query.designation,
      role: query.role,
      group: query.group,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });

    response.status(200).json(result);
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const user = await this.getUser.execute(id);

    response.status(200).json({ data: user });
  };

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createInternalUserSchema.parse(request.body);
    const user = await this.createUser.execute(input);

    response.status(201).json({ data: user });
  };

  update = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const { id } = idParamsSchema.parse(request.params);
    const input = updateInternalUserSchema.parse(request.body);
    const user = await this.updateUser.execute(id, input, principal.userId);

    response.status(200).json({ data: user });
  };

  resetPassword = async (request: Request, response: Response): Promise<void> => {
    const { id } = idParamsSchema.parse(request.params);
    const input = resetInternalUserPasswordSchema.parse(request.body);

    await this.resetPasswordUseCase.execute(id, input);

    response.status(204).send();
  };

  deactivate = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const { id } = idParamsSchema.parse(request.params);

    await this.deactivateUser.execute(id, principal.userId);

    response.status(204).send();
  };
}
