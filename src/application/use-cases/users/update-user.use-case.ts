import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import type { UserDTO } from '../../dtos/user.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import { User, type UserInput } from '../../../domain/entities/user.entity.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';

export class UpdateUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(id: string, input: UserInput): Promise<UserDTO> {
    const existing = await this.users.findById(id);
    if (!existing) {
      throw new NotFoundError('User not found.', 'USER_NOT_FOUND');
    }

    const updated = User.update(existing.toProps(), input);
    const duplicateEmail = await this.users.findByEmail(updated.toProps().email);
    if (duplicateEmail && duplicateEmail.id !== id) {
      throw new ConflictError('A user with this email already exists.', 'USER_EMAIL_TAKEN');
    }

    const saved = await this.users.save(updated);
    return toUserDTO(saved);
  }
}
