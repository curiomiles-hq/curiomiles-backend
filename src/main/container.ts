import { GetUserByIdUseCase } from '../application/use-cases/users/get-user-by-id.use-case.js';
import { ListUsersUseCase } from '../application/use-cases/users/list-users.use-case.js';
import { RegisterUserUseCase } from '../application/use-cases/users/register-user.use-case.js';
import { ScryptPasswordHasher } from '../infrastructure/crypto/scrypt-password-hasher.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';

export interface Container {
  userController: UserController;
}

/**
 * Composition root: the only place where ports are wired to concrete
 * adapters. Swapping Mongoose for another store means changing this file
 * plus a new repository implementation — nothing in domain/application.
 */
export function buildContainer(): Container {
  const userRepository = new MongooseUserRepository();
  const passwordHasher = new ScryptPasswordHasher();
  const idGenerator = new CryptoIdGenerator();

  const registerUserUseCase = new RegisterUserUseCase(userRepository, passwordHasher, idGenerator);
  const getUserByIdUseCase = new GetUserByIdUseCase(userRepository);
  const listUsersUseCase = new ListUsersUseCase(userRepository);

  return {
    userController: new UserController(registerUserUseCase, getUserByIdUseCase, listUsersUseCase),
  };
}
