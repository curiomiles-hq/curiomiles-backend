import { ConflictError } from '../../errors/application.error.js';
import type { UserDTO } from '../../dtos/user.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import { resolveUserReferences } from '../../services/user-reference-validator.js';
import { User, type UserInput } from '../../../domain/entities/user.entity.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';

export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: UserInput): Promise<UserDTO> {
    const user = User.create(input, this.ids.generate());
    const references = await resolveUserReferences(
      this.departments,
      this.designations,
      user.toProps(),
    );
    const existing = await this.users.findByEmail(user.toProps().email);
    if (existing) {
      throw new ConflictError('A user with this email already exists.', 'USER_EMAIL_TAKEN');
    }

    const saved = await this.users.save(user);
    return toUserDTO(
      saved,
      { id: references.department.id, name: references.department.name },
      { id: references.designation.id, name: references.designation.name },
    );
  }
}
