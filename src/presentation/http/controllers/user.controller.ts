import type { RequestHandler } from 'express';
import type { CreateUserUseCase } from '../../../application/use-cases/users/create-user.use-case.js';
import type { ListUsersUseCase } from '../../../application/use-cases/users/list-users.use-case.js';
import type { UpdateUserUseCase } from '../../../application/use-cases/users/update-user.use-case.js';
import {
  listUsersQuerySchema,
  userBodySchema,
  userIdParamSchema,
} from '../schemas/user.schemas.js';

export class UserController {
  constructor(
    private readonly listUsersUseCase: ListUsersUseCase,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly updateUserUseCase: UpdateUserUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listUsersQuerySchema.parse(request.query);
    const result = await this.listUsersUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  create: RequestHandler = async (request, response) => {
    const input = userBodySchema.parse(request.body);
    const user = await this.createUserUseCase.execute(input);
    response.status(201).json({ data: user });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = userIdParamSchema.parse(request.params);
    const input = userBodySchema.parse(request.body);
    const user = await this.updateUserUseCase.execute(id, input);
    response.status(200).json({ data: user });
  };
}
