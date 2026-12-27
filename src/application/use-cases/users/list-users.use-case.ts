import type { UserDTO, UserListMeta } from '../../dtos/user.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type {
  UserListQuery,
  UserRepository,
} from '../../../domain/repositories/user.repository.js';

export interface ListUsersResult {
  items: UserDTO[];
  meta: UserListMeta;
}

export class ListUsersUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
  ) {}

  async execute(query: UserListQuery): Promise<ListUsersResult> {
    const [{ items, total }, departmentList, designationList] = await Promise.all([
      this.users.list(query),
      this.departments.list(),
      this.designations.list(),
    ]);
    const departmentsById = new Map(
      departmentList.map((department) => [
        department.id,
        { id: department.id, name: department.name },
      ]),
    );
    const designationsById = new Map(
      designationList.map((designation) => [
        designation.id,
        { id: designation.id, name: designation.name },
      ]),
    );

    return {
      items: items.map((user) => {
        const props = user.toProps();
        return toUserDTO(
          user,
          departmentsById.get(props.departmentId) ?? {
            id: props.departmentId,
            name: 'Unknown',
          },
          designationsById.get(props.designationId) ?? {
            id: props.designationId,
            name: 'Unknown',
          },
        );
      }),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}
