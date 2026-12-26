import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../../src/infrastructure/config/env.js';

describe('loadEnv', () => {
  it('applies defaults for optional settings', () => {
    const env = loadEnv({
      MONGODB_URL: 'mongodb://localhost:27017',
      MONGODB_DB_NAME: 'curiomiles_test',
    });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGIN).toBe('*');
    expect(env.LOG_LEVEL).toBe('info');
  });

  it('rejects an invalid MongoDB URL', () => {
    expect(() =>
      loadEnv({
        MONGODB_URL: 'http://localhost:27017',
        MONGODB_DB_NAME: 'curiomiles_test',
      }),
    ).toThrow(/Invalid environment configuration/);
  });
});
