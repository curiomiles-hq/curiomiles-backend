import type { User } from '../../domain/entities/user.entity.js';
import type { UserDTO } from '../dtos/user.dto.js';

/** Maps a domain entity to its public DTO, stripping sensitive fields. */
export function toUserDTO(user: User): UserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
