import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import type { UserDTO } from '../../dtos/user.dto.js';
import { NotFoundError } from '../../errors/application.error.js';
import { toUserDTO } from '../../mappers/user.mapper.js';

export class GetUserByIdUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(id: string): Promise<UserDTO> {
    const user = await this.users.findById(id);

    if (!user) {
      throw new NotFoundError(`User with id "${id}" was not found.`, 'USER_NOT_FOUND');
    }

    return toUserDTO(user);
  }
}
