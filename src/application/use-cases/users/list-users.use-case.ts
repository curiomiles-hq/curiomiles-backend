import type { UserDTO, UserListMeta } from '../../dtos/user.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import type {
  UserListQuery,
  UserRepository,
} from '../../../domain/repositories/user.repository.js';

export interface ListUsersResult {
  items: UserDTO[];
  meta: UserListMeta;
}

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(query: UserListQuery): Promise<ListUsersResult> {
    const { items, total, facets } = await this.users.list(query);
    return {
      items: items.map(toUserDTO),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        facets: {
          departments: [...facets.departments].sort((left, right) => left.localeCompare(right)),
          designations: [...facets.designations].sort((left, right) => left.localeCompare(right)),
        },
      },
    };
  }
}
