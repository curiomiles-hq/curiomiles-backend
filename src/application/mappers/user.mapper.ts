import type { NamedRefDTO } from '../dtos/ref.dto.js';
import type { UserDTO } from '../dtos/user.dto.js';
import type { User } from '../../domain/entities/user.entity.js';

export function toUserDTO(user: User, department: NamedRefDTO, designation: NamedRefDTO): UserDTO {
  const props = user.toProps();
  return {
    id: props.id,
    firstName: props.firstName,
    lastName: props.lastName,
    phoneCountryCode: props.phoneCountryCode,
    phoneNumber: props.phoneNumber,
    email: props.email,
    designation,
    department,
  };
}
