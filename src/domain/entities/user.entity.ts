import { DomainError } from '../errors/domain.error.js';
import { Email } from '../value-objects/email.value-object.js';

export interface UserProps {
  id: string;
  name: string;
  email: Email;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserProps {
  id: string;
  name: string;
  email: string;
  /** Already hashed by an application port; the entity never sees plaintext. */
  passwordHash: string;
  now?: Date;
}

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;

/**
 * User aggregate root. All invariants are enforced here so every entry point
 * (HTTP API, internal tools, jobs) goes through the same business rules.
 */
export class User {
  private constructor(private readonly props: UserProps) {}

  static create(input: CreateUserProps): User {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('User id is required.', 'USER_ID_REQUIRED');
    }

    const name = input.name.trim();
    if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
      throw new DomainError(
        `User name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
        'INVALID_USER_NAME',
      );
    }

    if (input.passwordHash.trim().length === 0) {
      throw new DomainError('User password hash is required.', 'USER_PASSWORD_HASH_REQUIRED');
    }

    const email = Email.create(input.email);
    const now = input.now ?? new Date();

    return new User({
      id,
      name,
      email,
      passwordHash: input.passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Rebuilds an entity from already-persisted state (used by repositories). */
  static rehydrate(props: UserProps): User {
    return new User({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get email(): string {
    return this.props.email.value;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
