/**
 * Application port for password hashing. Implemented in infrastructure
 * (scrypt today) so use cases never depend on a concrete crypto library.
 */
export interface PasswordHasher {
  hash(plainText: string): Promise<string>;
  verify(plainText: string, storedHash: string): Promise<boolean>;
}
