import { z } from 'zod';

const DEFAULT_JWT_SECRET = 'local-development-jwt-secret-change-me';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    MONGODB_URL: z
      .string()
      .min(1)
      .refine(
        (value) => value.startsWith('mongodb://') || value.startsWith('mongodb+srv://'),
        'must start with mongodb:// or mongodb+srv://',
      ),
    MONGODB_DB_NAME: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9_-]+$/, 'may contain only letters, numbers, underscores, and hyphens'),
    CORS_ORIGIN: z.string().default('*'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    JWT_SECRET: z.string().min(16).default(DEFAULT_JWT_SECRET),
    JWT_EXPIRES_IN: z.string().trim().min(1).max(32).default('8h'),
    GOOGLE_CLIENT_ID: z.string().trim().default(''),
    GOOGLE_ALLOWED_DOMAIN: z.string().trim().min(1).default('curiomiles.com'),
    GOOGLE_ADMIN_EMAIL: z.string().trim().default(''),
    GEONAMES_DATA_DIR: z.string().trim().min(1).default('../../../destination-service'),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV === 'production' && value.JWT_SECRET === DEFAULT_JWT_SECRET) {
      context.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'must be set in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Validates and parses environment variables. Fails fast at startup instead of
 * letting misconfiguration surface as a runtime error much later.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');

    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}
