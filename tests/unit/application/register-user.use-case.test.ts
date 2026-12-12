import { beforeEach, describe, expect, it } from 'vitest';
import {
  ConflictError,
  ValidationError,
} from '../../../src/application/errors/application.error.js';
import { RegisterUserUseCase } from '../../../src/application/use-cases/users/register-user.use-case.js';
import { DomainError } from '../../../src/domain/errors/domain.error.js';
import { FakePasswordHasher, SequentialIdGenerator } from '../../support/fakes.js';
import { InMemoryUserRepository } from '../../support/in-memory-user.repository.js';

describe('RegisterUserUseCase', () => {
  let users: InMemoryUserRepository;
  let useCase: RegisterUserUseCase;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    useCase = new RegisterUserUseCase(users, new FakePasswordHasher(), new SequentialIdGenerator());
  });

  it('registers a user and returns a DTO without the password hash', async () => {
    const dto = await useCase.execute({
      name: 'Ada Lovelace',
      email: 'Ada@Example.com',
      password: 'correct-horse',
    });

    expect(dto).toMatchObject({
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(dto).not.toHaveProperty('passwordHash');
    expect(Number.isNaN(Date.parse(dto.createdAt))).toBe(false);

    const stored = await users.findById('user-1');
    expect(stored?.passwordHash).toBe('hashed:correct-horse');
  });

  it('stores the email in normalized form', async () => {
    const dto = await useCase.execute({
      name: 'Grace Hopper',
      email: '  GRACE@example.COM ',
      password: 'supersecret',
    });

    expect(dto.email).toBe('grace@example.com');
    expect(await users.findByEmail('GRACE@example.com')).not.toBeNull();
  });

  it('rejects duplicate emails with a ConflictError', async () => {
    await useCase.execute({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct-horse',
    });

    await expect(
      useCase.execute({
        name: 'Another Ada',
        email: 'ADA@example.com',
        password: 'another-pass',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects invalid emails with a DomainError', async () => {
    await expect(
      useCase.execute({
        name: 'Ada Lovelace',
        email: 'not-an-email',
        password: 'correct-horse',
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });

  it('rejects short passwords with a ValidationError', async () => {
    await expect(
      useCase.execute({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'short',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects names that are too short with a DomainError', async () => {
    await expect(
      useCase.execute({
        name: 'A',
        email: 'ada@example.com',
        password: 'correct-horse',
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });
});
