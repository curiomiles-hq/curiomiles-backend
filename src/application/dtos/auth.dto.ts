import type { PermissionKey } from '../../domain/entities/permission-rule.entity.js';
import type { UserDTO } from './user.dto.js';

export interface AuthProfileDTO {
  user: UserDTO;
  permissions: PermissionKey[];
}

export interface AuthSessionDTO extends AuthProfileDTO {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}
