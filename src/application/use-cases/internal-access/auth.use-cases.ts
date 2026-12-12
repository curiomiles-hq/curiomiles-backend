import type { InternalAccessProfileDTO, LoginResponseDTO } from '../../dtos/internal-access.dto.js';
import { AuthenticationError, ValidationError } from '../../errors/application.error.js';
import {
  toInternalGroupDTO,
  toInternalRoleDTO,
  toInternalUserDTO,
} from '../../mappers/internal-access.mapper.js';
import type { PasswordHasher } from '../../ports/password-hasher.port.js';
import type { TokenService } from '../../ports/token-service.port.js';
import { assertValidPassword } from '../../utils/password-policy.js';
import type { InternalAccessResolver } from '../../services/internal-access.resolver.js';
import type { InternalUserRepository } from '../../../domain/repositories/internal-user.repository.js';
import type {
  InternalGroupDTO,
  InternalRoleDTO,
  InternalUserDTO,
} from '../../dtos/internal-access.dto.js';

export interface InternalPrincipal {
  userId: string;
  user: InternalUserDTO;
  roles: InternalRoleDTO[];
  groups: InternalGroupDTO[];
  permissions: string[];
}

export interface LoginInternalUserInput {
  email: string;
  password: string;
}

export class LoginInternalUserUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly accessResolver: InternalAccessResolver,
  ) {}

  async execute(input: LoginInternalUserInput): Promise<LoginResponseDTO> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());

    if (!user || !user.isActive) {
      throw new AuthenticationError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AuthenticationError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const loggedIn = user.withLastLogin();
    await this.users.update(loggedIn);

    const access = await this.accessResolver.resolve(loggedIn);
    const accessToken = await this.tokens.sign(loggedIn.id);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.tokens.expiresIn,
      user: toInternalUserDTO(loggedIn),
      roles: access.roles.map(toInternalRoleDTO),
      groups: access.groups.map(toInternalGroupDTO),
      permissions: access.permissions,
    };
  }
}

export class GetCurrentInternalUserUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly accessResolver: InternalAccessResolver,
  ) {}

  async execute(userId: string): Promise<InternalAccessProfileDTO> {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new AuthenticationError('Account is not active.', 'ACCOUNT_INACTIVE');
    }

    const access = await this.accessResolver.resolve(user);

    return {
      user: toInternalUserDTO(user),
      roles: access.roles.map(toInternalRoleDTO),
      groups: access.groups.map(toInternalGroupDTO),
      permissions: access.permissions,
    };
  }
}

export interface ChangeInternalPasswordInput {
  currentPassword: string;
  newPassword: string;
}

export class ChangeInternalPasswordUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(userId: string, input: ChangeInternalPasswordInput): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new AuthenticationError('Account is not active.', 'ACCOUNT_INACTIVE');
    }

    const currentMatches = await this.passwordHasher.verify(
      input.currentPassword,
      user.passwordHash,
    );
    if (!currentMatches) {
      throw new ValidationError('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    assertValidPassword(input.newPassword);

    const passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.users.update(user.changePasswordHash(passwordHash));
  }
}

export class VerifyInternalAccessTokenUseCase {
  constructor(
    private readonly users: InternalUserRepository,
    private readonly tokens: TokenService,
    private readonly accessResolver: InternalAccessResolver,
  ) {}

  async execute(token: string): Promise<InternalPrincipal> {
    let subject: string;

    try {
      subject = (await this.tokens.verify(token)).subject;
    } catch {
      throw new AuthenticationError('Invalid or expired access token.', 'INVALID_TOKEN');
    }

    const user = await this.users.findById(subject);
    if (!user || !user.isActive) {
      throw new AuthenticationError('Account is not active.', 'ACCOUNT_INACTIVE');
    }

    const access = await this.accessResolver.resolve(user);

    return {
      userId: user.id,
      user: toInternalUserDTO(user),
      roles: access.roles.map(toInternalRoleDTO),
      groups: access.groups.map(toInternalGroupDTO),
      permissions: access.permissions,
    };
  }
}
