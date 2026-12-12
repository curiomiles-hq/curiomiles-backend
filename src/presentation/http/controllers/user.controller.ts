import type { Request, Response } from 'express';
import type { GetUserByIdUseCase } from '../../../application/use-cases/users/get-user-by-id.use-case.js';
import type { ListUsersUseCase } from '../../../application/use-cases/users/list-users.use-case.js';
import type { RegisterUserUseCase } from '../../../application/use-cases/users/register-user.use-case.js';
import {
  createUserSchema,
  listUsersQuerySchema,
  userIdParamsSchema,
} from '../schemas/user.schemas.js';

export class UserController {
  constructor(
    private readonly registerUser: RegisterUserUseCase,
    private readonly getUserById: GetUserByIdUseCase,
    private readonly listUsers: ListUsersUseCase,
  ) {}

  create = async (request: Request, response: Response): Promise<void> => {
    const input = createUserSchema.parse(request.body);
    const user = await this.registerUser.execute(input);

    response.status(201).json({ data: user });
  };

  getById = async (request: Request, response: Response): Promise<void> => {
    const { id } = userIdParamsSchema.parse(request.params);
    const user = await this.getUserById.execute(id);

    response.status(200).json({ data: user });
  };

  list = async (request: Request, response: Response): Promise<void> => {
    const query = listUsersQuerySchema.parse(request.query);
    const result = await this.listUsers.execute(query);

    response.status(200).json(result);
  };
}
