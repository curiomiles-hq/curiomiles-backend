import { User } from '../../../../domain/entities/user.entity.js';
import { Email } from '../../../../domain/value-objects/email.value-object.js';
import type { UserDocument } from '../models/user.model.js';

export function toDomainUser(document: UserDocument): User {
  return User.rehydrate({
    id: document._id,
    name: document.name,
    email: Email.create(document.email),
    passwordHash: document.passwordHash,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

export function toPersistenceUser(user: User): UserDocument {
  return {
    _id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
