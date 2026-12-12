import type { IdGenerator } from '../../src/application/ports/id-generator.port.js';
import type { PasswordHasher } from '../../src/application/ports/password-hasher.port.js';

export class SequentialIdGenerator implements IdGenerator {
  private sequence = 0;

  generate(): string {
    this.sequence += 1;
    return `user-${this.sequence}`;
  }
}

/** Deterministic, deliberately insecure hasher for unit tests only. */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plainText: string): Promise<string> {
    return `hashed:${plainText}`;
  }

  async verify(plainText: string, storedHash: string): Promise<boolean> {
    return storedHash === `hashed:${plainText}`;
  }
}
