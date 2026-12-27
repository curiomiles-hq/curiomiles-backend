import {
  AuthenticationError,
  ForbiddenError,
  ServiceUnavailableError,
} from '../../errors/application.error.js';
import type { AuthSessionDTO } from '../../dtos/auth.dto.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import type { GoogleIdentityVerifier } from '../../ports/google-identity-verifier.port.js';
import type { TokenService } from '../../ports/token-service.port.js';
import { resolveUserPermissions } from '../../services/effective-permissions.js';
import type { DepartmentRepository } from '../../../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../domain/repositories/designation.repository.js';
import type { PermissionRuleRepository } from '../../../domain/repositories/permission-rule.repository.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';

export interface LoginWithGoogleInput {
  idToken: string;
}

export class LoginWithGoogleUseCase {
  constructor(
    private readonly googleIdentities: GoogleIdentityVerifier,
    private readonly users: UserRepository,
    private readonly departments: DepartmentRepository,
    private readonly designations: DesignationRepository,
    private readonly rules: PermissionRuleRepository,
    private readonly tokens: TokenService,
    private readonly allowedDomain: string,
  ) {}

  async execute(input: LoginWithGoogleInput): Promise<AuthSessionDTO> {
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
      throw new ForbiddenError(
        'No internal account is provisioned for this email. Ask an administrator to add you.',
        'SSO_ACCOUNT_NOT_PROVISIONED',
      );
    }

    const props = user.toProps();
    if (props.googleId !== null && props.googleId !== identity.subject) {
      throw new ForbiddenError(
        'This account is linked to a different Google identity.',
        'GOOGLE_ACCOUNT_MISMATCH',
      );
    }
    if (props.googleId === null) {
      user = await this.users.save(user.linkGoogleAccount(identity.subject));
    }

    const [department, designation, permissions] = await Promise.all([
      this.departments.findById(props.departmentId),
      this.designations.findById(props.designationId),
      resolveUserPermissions(this.rules, user),
    ]);
    const accessToken = await this.tokens.sign(user.id);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.tokens.expiresIn,
      user: toUserDTO(
        user,
        department
          ? { id: department.id, name: department.name }
          : { id: props.departmentId, name: 'Unknown' },
        designation
          ? { id: designation.id, name: designation.name }
          : { id: props.designationId, name: 'Unknown' },
      ),
      permissions,
    };
  }
}
