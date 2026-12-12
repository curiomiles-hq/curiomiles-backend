import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import type { PaginatedUsersDTO } from '../../dtos/user.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';

export interface ListUsersInput {
  limit?: number;
  offset?: number;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: ListUsersInput = {}): Promise<PaginatedUsersDTO> {
    // Clamp here as well as in the HTTP schema: use cases are entry points for
    // internal tools and jobs, not just the REST API.
    const limit = Math.min(Math.max(input.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
    const offset = Math.max(input.offset ?? 0, 0);

    const [users, total] = await Promise.all([
      this.users.findAll({ limit, offset }),
      this.users.count(),
    ]);

    return {
      data: users.map(toUserDTO),
      meta: { total, limit, offset },
    };
  }
}
