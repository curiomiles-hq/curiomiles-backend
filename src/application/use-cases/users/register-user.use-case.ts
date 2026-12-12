import { User } from '../../../domain/entities/user.entity.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import { Email } from '../../../domain/value-objects/email.value-object.js';
import type { UserDTO } from '../../dtos/user.dto.js';
import { ConflictError, ValidationError } from '../../errors/application.error.js';
import { toUserDTO } from '../../mappers/user.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { PasswordHasher } from '../../ports/password-hasher.port.js';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: RegisterUserInput): Promise<UserDTO> {
    if (
      input.password.length < MIN_PASSWORD_LENGTH ||
      input.password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new ValidationError(
        `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
        'INVALID_PASSWORD',
      );
    }

    // Normalize before querying so "Ada@Example.com " cannot bypass uniqueness.
    const email = Email.create(input.email);

    const existing = await this.users.findByEmail(email.value);
    if (existing) {
      throw new ConflictError(
        'A user with this email already exists.',
        'USER_EMAIL_ALREADY_EXISTS',
      );
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create({
      id: this.idGenerator.generate(),
      name: input.name,
      email: email.value,
      passwordHash,
    });

    await this.users.save(user);

    return toUserDTO(user);
  }
}
