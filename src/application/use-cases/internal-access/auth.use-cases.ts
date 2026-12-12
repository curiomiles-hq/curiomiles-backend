import { randomBytes } from 'node:crypto';

import { InternalUser } from '../../../domain/entities/internal-user.entity.js';
import type { InternalRoleRepository } from '../../../domain/repositories/internal-role.repository.js';
import type { InternalAccessProfileDTO, LoginResponseDTO } from '../../dtos/internal-access.dto.js';
import {
  AuthenticationError,
  ForbiddenError,
  ServiceUnavailableError,
  ValidationError,
} from '../../errors/application.error.js';
import {
  toInternalGroupDTO,
  toInternalRoleDTO,
  toInternalUserDTO,
} from '../../mappers/internal-access.mapper.js';
import type { GoogleIdentityVerifier } from '../../ports/google-identity-verifier.port.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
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

export interface LoginWithGoogleInput {
  idToken: string;
}

/**
 * Google SSO via an ID token from Google Identity Services. Only verified
 * @curiomiles.com accounts are accepted. Existing internal users are linked on
 * first login; the configured admin email is auto-provisioned as SUPER_ADMIN;
 * every other unprovisioned email is refused.
 */
export class LoginWithGoogleUseCase {
  constructor(
    private readonly googleIdentities: GoogleIdentityVerifier,
    private readonly users: InternalUserRepository,
    private readonly roles: InternalRoleRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly idGenerator: IdGenerator,
    private readonly tokens: TokenService,
    private readonly accessResolver: InternalAccessResolver,
    private readonly allowedDomain: string,
    private readonly adminEmail: string,
  ) {}

  async execute(input: LoginWithGoogleInput): Promise<LoginResponseDTO> {
    if (!this.googleIdentities.isConfigured()) {
      throw new ServiceUnavailableError('Google SSO is not configured.', 'SSO_NOT_CONFIGURED');
    }

    let identity;
    try {
      identity = await this.googleIdentities.verifyIdToken(input.idToken);
    } catch {
      throw new AuthenticationError('Invalid Google credential.', 'INVALID_GOOGLE_TOKEN');
    }

    if (!identity.emailVerified) {
      throw new ForbiddenError('The Google email is not verified.', 'SSO_EMAIL_NOT_VERIFIED');
    }

    const email = identity.email.trim().toLowerCase();
    const domain = this.allowedDomain.trim().toLowerCase().replace(/^@/, '');
    const emailDomain = email.split('@')[1] ?? '';
    const hostedDomain = identity.hostedDomain?.toLowerCase() ?? null;

    if (emailDomain !== domain || (hostedDomain !== null && hostedDomain !== domain)) {
      throw new ForbiddenError(
        `Only Google accounts on the ${domain} domain are allowed.`,
        'SSO_DOMAIN_NOT_ALLOWED',
      );
    }

    let user = await this.users.findByEmail(email);

    if (!user) {
      if (email !== this.adminEmail.trim().toLowerCase()) {
        throw new ForbiddenError(
          'No internal account is provisioned for this email. Ask an administrator to add you.',
          'SSO_ACCOUNT_NOT_PROVISIONED',
        );
      }

      const superAdminRole = await this.roles.findByCode('SUPER_ADMIN');
      if (!superAdminRole) {
        throw new ServiceUnavailableError(
          'Default internal roles are not seeded. Run npm run seed:internal-admin.',
          'SSO_BOOTSTRAP_ROLES_MISSING',
        );
      }

      const passwordHash = await this.passwordHasher.hash(randomBytes(32).toString('hex'));

      user = InternalUser.create({
        id: this.idGenerator.generate(),
        name: identity.name?.trim() || 'Super Admin',
        email,
        passwordHash,
        googleId: identity.subject,
        roleIds: [superAdminRole.id],
        status: 'active',
      });

      await this.users.save(user);
    } else {
      if (!user.isActive) {
        throw new AuthenticationError('Account is not active.', 'ACCOUNT_INACTIVE');
      }

      if (user.googleId !== null && user.googleId !== identity.subject) {
        throw new ForbiddenError(
          'This account is linked to a different Google identity.',
          'GOOGLE_ACCOUNT_MISMATCH',
        );
      }

      if (user.googleId === null) {
        user = user.linkGoogleAccount(identity.subject);
      }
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
