import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '../../application/ports/password-hasher.port.js';

const SCHEME = 'scrypt';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

function deriveKey(plainText: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(plainText, salt, KEY_LENGTH, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
  });
}

/**
 * Uses Node's built-in scrypt (memory-hard KDF), so there is no native
 * dependency to compile. Hash format: `scrypt$<salt-hex>$<key-hex>`.
 */
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(plainText: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES).toString('hex');
    const derivedKey = await deriveKey(plainText, salt);

    return `${SCHEME}$${salt}$${derivedKey.toString('hex')}`;
  }

  async verify(plainText: string, storedHash: string): Promise<boolean> {
    const [scheme, salt, expectedHex] = storedHash.split('$');

    if (scheme !== SCHEME || !salt || !expectedHex) {
      return false;
    }

    const expected = Buffer.from(expectedHex, 'hex');
    const actual = await deriveKey(plainText, salt);

    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
}
