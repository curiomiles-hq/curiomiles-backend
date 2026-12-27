import { describe, expect, it } from 'vitest';
import { GetCurrentSessionUseCase } from '../../../src/application/use-cases/auth/get-current-session.use-case.js';
import { LoginWithGoogleUseCase } from '../../../src/application/use-cases/auth/login-with-google.use-case.js';
import type {
  GoogleIdentity,
  GoogleIdentityVerifier,
} from '../../../src/application/ports/google-identity-verifier.port.js';
import { Department } from '../../../src/domain/entities/department.entity.js';
import { Designation } from '../../../src/domain/entities/designation.entity.js';
import { PermissionRule } from '../../../src/domain/entities/permission-rule.entity.js';
import { User, type UserInput } from '../../../src/domain/entities/user.entity.js';
import type { DepartmentRepository } from '../../../src/domain/repositories/department.repository.js';
import type { DesignationRepository } from '../../../src/domain/repositories/designation.repository.js';
import type { PermissionRuleRepository } from '../../../src/domain/repositories/permission-rule.repository.js';
import type { UserRepository } from '../../../src/domain/repositories/user.repository.js';
import { JoseTokenService } from '../../../src/infrastructure/auth/jose-token-service.js';

const TEST_SECRET = 'test-secret-at-least-16-chars';
const TEST_EXPIRES_IN = '1h';

function makeUserInput(overrides: Partial<UserInput> = {}): UserInput {
  return {
    firstName: 'Pratiyush',
    lastName: 'Ray',
    phoneCountryCode: '+91',
    phoneNumber: '9816044210',
    email: 'pratiyush@curiomiles.com',
    designationId: '6b30a907e707a76544314948',
    departmentId: '6b30a907e707a76544314940',
    ...overrides,
  };
}

function makeIdentity(overrides: Partial<GoogleIdentity> = {}): GoogleIdentity {
  return {
    subject: 'google-sub-1',
    email: 'pratiyush@curiomiles.com',
    emailVerified: true,
    hostedDomain: 'curiomiles.com',
    name: 'Pratiyush Ray',
    ...overrides,
  };
}

class FakeGoogleVerifier implements GoogleIdentityVerifier {
  configured = true;
  identity = makeIdentity();
  fail = false;

  isConfigured(): boolean {
    return this.configured;
  }

  async verifyIdToken(): Promise<GoogleIdentity> {
    if (this.fail) {
      throw new Error('Verification failed.');
    }
    return this.identity;
  }
}

function createRepos() {
  const users = new Map<string, User>();
  const departments = new Map<string, Department>();
  const designations = new Map<string, Designation>();
  const rules = new Map<string, PermissionRule>();
  const ruleKey = (targetType: string, targetId: string) => `${targetType}:${targetId}`;

  const userRepository: UserRepository = {
    async list() {
      return { items: [...users.values()], total: users.size };
    },
    async findById(id) {
      return users.get(id) ?? null;
    },
    async findByEmail(email) {
      const normalized = email.trim().toLowerCase();
      return [...users.values()].find((user) => user.toProps().email === normalized) ?? null;
    },
    async save(user) {
      users.set(user.id, user);
      return user;
    },
  };
  const departmentRepository: DepartmentRepository = {
    async list() {
      return [...departments.values()];
    },
    async findById(id) {
      return departments.get(id) ?? null;
    },
    async findByName(name) {
      return (
        [...departments.values()].find(
          (department) => department.name.toLowerCase() === name.trim().toLowerCase(),
        ) ?? null
      );
    },
    async save(department) {
      departments.set(department.id, department);
      return department;
    },
    async isInUse() {
      return false;
    },
    async remove(id) {
      departments.delete(id);
    },
  };
  const designationRepository: DesignationRepository = {
    async list() {
      return [...designations.values()];
    },
    async findById(id) {
      return designations.get(id) ?? null;
    },
    async findByName(name) {
      return (
        [...designations.values()].find(
          (designation) => designation.name.toLowerCase() === name.trim().toLowerCase(),
        ) ?? null
      );
    },
    async save(designation) {
      designations.set(designation.id, designation);
      return designation;
    },
    async isInUse() {
      return false;
    },
    async remove(id) {
      designations.delete(id);
    },
  };
  const permissionRuleRepository: PermissionRuleRepository = {
    async listAll() {
      return [...rules.values()];
    },
    async findByTarget(targetType, targetId) {
      return rules.get(ruleKey(targetType, targetId)) ?? null;
    },
    async save(rule) {
      const props = rule.toProps();
      rules.set(ruleKey(props.targetType, props.targetId), rule);
      return rule;
    },
  };

  departments.set(
    '6b30a907e707a76544314940',
    Department.restore({ id: '6b30a907e707a76544314940', name: 'Management' }),
  );
  designations.set(
    '6b30a907e707a76544314948',
    Designation.restore({ id: '6b30a907e707a76544314948', name: 'Founder' }),
  );
  rules.set(
    ruleKey('department', '6b30a907e707a76544314940'),
    PermissionRule.create({
      targetType: 'department',
      targetId: '6b30a907e707a76544314940',
      permissions: ['supply.stays', 'supply.transport'],
    }),
  );
  rules.set(
    ruleKey('designation', '6b30a907e707a76544314948'),
    PermissionRule.create({
      targetType: 'designation',
      targetId: '6b30a907e707a76544314948',
      permissions: ['users.manage'],
    }),
  );

  return {
    users,
    departments,
    designations,
    rules,
    userRepository,
    departmentRepository,
    designationRepository,
    permissionRuleRepository,
  };
}

function setup() {
  const repos = createRepos();
  const user = User.restore({
    ...User.create(makeUserInput()).toProps(),
    id: '6b30a907e707a76544314952',
  });
  repos.users.set(user.id, user);
  const verifier = new FakeGoogleVerifier();
  const tokens = new JoseTokenService(TEST_SECRET, TEST_EXPIRES_IN);
  const login = new LoginWithGoogleUseCase(
    verifier,
    repos.userRepository,
    repos.departmentRepository,
    repos.designationRepository,
    repos.permissionRuleRepository,
    tokens,
    'curiomiles.com',
  );
  return { repos, verifier, tokens, login, user };
}

describe('LoginWithGoogleUseCase', () => {
  it('signs in a provisioned user, links the Google account, and returns effective permissions', async () => {
    const { repos, verifier, tokens, login } = setup();
    verifier.identity = makeIdentity({ email: 'Pratiyush@Curiomiles.com' });

    const session = await login.execute({ idToken: 'google-id-token' });

    expect(session).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: TEST_EXPIRES_IN,
      user: {
        id: '6b30a907e707a76544314952',
        firstName: 'Pratiyush',
        lastName: 'Ray',
        email: 'pratiyush@curiomiles.com',
        department: { id: '6b30a907e707a76544314940', name: 'Management' },
        designation: { id: '6b30a907e707a76544314948', name: 'Founder' },
      },
      permissions: ['supply.stays', 'supply.transport', 'users.view', 'users.manage'],
    });
    expect(await tokens.verify(session.accessToken)).toEqual({
      subject: '6b30a907e707a76544314952',
    });
    expect(repos.users.get('6b30a907e707a76544314952')?.googleId).toBe('google-sub-1');

    const second = await login.execute({ idToken: 'google-id-token' });
    expect(second.accessToken).toBeTruthy();
  });

  it('rejects unconfigured SSO, invalid tokens, unverified emails, and foreign domains', async () => {
    const { verifier, login } = setup();

    verifier.configured = false;
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'SSO_NOT_CONFIGURED',
    });

    verifier.configured = true;
    verifier.fail = true;
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'INVALID_GOOGLE_TOKEN',
    });

    verifier.fail = false;
    verifier.identity = makeIdentity({ emailVerified: false });
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'SSO_EMAIL_NOT_VERIFIED',
    });

    verifier.identity = makeIdentity({ email: 'someone@gmail.com', hostedDomain: null });
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'SSO_DOMAIN_NOT_ALLOWED',
    });

    verifier.identity = makeIdentity({
      email: 'pratiyush@curiomiles.com',
      hostedDomain: 'other.com',
    });
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'SSO_DOMAIN_NOT_ALLOWED',
    });
  });

  it('rejects unprovisioned accounts and mismatched Google identities', async () => {
    const { repos, verifier, login } = setup();

    verifier.identity = makeIdentity({ email: 'new.person@curiomiles.com' });
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'SSO_ACCOUNT_NOT_PROVISIONED',
    });

    const existing = repos.users.get('6b30a907e707a76544314952')!;
    repos.users.set('6b30a907e707a76544314952', existing.linkGoogleAccount('google-sub-existing'));
    verifier.identity = makeIdentity({ subject: 'google-sub-other' });
    await expect(login.execute({ idToken: 'token' })).rejects.toMatchObject({
      code: 'GOOGLE_ACCOUNT_MISMATCH',
    });
  });
});

describe('GetCurrentSessionUseCase', () => {
  it('returns the profile and permissions, and rejects missing users', async () => {
    const repos = createRepos();
    const user = User.restore({
      ...User.create(makeUserInput()).toProps(),
      id: '6b30a907e707a76544314952',
    });
    repos.users.set(user.id, user);
    const useCase = new GetCurrentSessionUseCase(
      repos.userRepository,
      repos.departmentRepository,
      repos.designationRepository,
      repos.permissionRuleRepository,
    );

    const profile = await useCase.execute('6b30a907e707a76544314952');
    expect(profile).toMatchObject({
      user: {
        id: '6b30a907e707a76544314952',
        department: { id: '6b30a907e707a76544314940', name: 'Management' },
        designation: { id: '6b30a907e707a76544314948', name: 'Founder' },
      },
      permissions: ['supply.stays', 'supply.transport', 'users.view', 'users.manage'],
    });

    await expect(useCase.execute('missing-user')).rejects.toMatchObject({
      code: 'ACCOUNT_INACTIVE',
    });
  });
});
