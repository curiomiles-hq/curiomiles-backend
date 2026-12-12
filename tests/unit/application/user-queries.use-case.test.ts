import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError } from '../../../src/application/errors/application.error.js';
import { GetUserByIdUseCase } from '../../../src/application/use-cases/users/get-user-by-id.use-case.js';
import { ListUsersUseCase } from '../../../src/application/use-cases/users/list-users.use-case.js';
import { RegisterUserUseCase } from '../../../src/application/use-cases/users/register-user.use-case.js';
import { FakePasswordHasher, SequentialIdGenerator } from '../../support/fakes.js';
import { InMemoryUserRepository } from '../../support/in-memory-user.repository.js';

describe('user query use cases', () => {
  let users: InMemoryUserRepository;
  let registerUser: RegisterUserUseCase;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    registerUser = new RegisterUserUseCase(
      users,
      new FakePasswordHasher(),
      new SequentialIdGenerator(),
    );
  });

  it('returns a user by id', async () => {
    const created = await registerUser.execute({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct-horse',
    });

    const found = await new GetUserByIdUseCase(users).execute(created.id);

    expect(found).toEqual(created);
  });

  it('throws NotFoundError for an unknown id', async () => {
    await expect(new GetUserByIdUseCase(users).execute('missing')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('lists users with pagination metadata', async () => {
    await registerUser.execute({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct-horse',
    });
    await registerUser.execute({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'correct-horse',
    });
    await registerUser.execute({
      name: 'Katherine Johnson',
      email: 'katherine@example.com',
      password: 'correct-horse',
    });

    const result = await new ListUsersUseCase(users).execute({ limit: 2, offset: 1 });

    expect(result.data).toHaveLength(2);
    expect(result.meta).toEqual({ total: 3, limit: 2, offset: 1 });
  });

  it('clamps pagination values into safe bounds', async () => {
    const result = await new ListUsersUseCase(users).execute({ limit: 1_000, offset: -5 });

    expect(result.meta).toEqual({ total: 0, limit: 100, offset: 0 });
  });
});
