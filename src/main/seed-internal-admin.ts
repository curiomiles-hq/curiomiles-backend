import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import {
  ensureInternalAdmin,
  seedDefaultInternalRoles,
} from '../infrastructure/database/seed/internal-access.seeder.js';
import { createLogger } from '../infrastructure/logging/logger.js';

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // .env is optional when configuration comes from the process environment.
  }

  const env = loadEnv();
  const logger = createLogger(env);

  const email = process.env.INTERNAL_ADMIN_EMAIL?.trim() || 'pratiyush@curiomiles.com';
  const password = process.env.INTERNAL_ADMIN_PASSWORD;
  const name = process.env.INTERNAL_ADMIN_NAME?.trim() || 'Super Admin';

  if (!email || !password) {
    throw new Error(
      'Set INTERNAL_ADMIN_EMAIL and INTERNAL_ADMIN_PASSWORD before running this seed.',
    );
  }

  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });

  try {
    const { roles, superAdminRoleId } = await seedDefaultInternalRoles();
    const result = await ensureInternalAdmin({
      name,
      email,
      password,
      superAdminRoleId,
    });

    logger.info(
      {
        email,
        created: result.created,
        roles: roles.map((role) => role.code),
      },
      result.created
        ? 'Bootstrap internal admin created.'
        : 'Bootstrap internal admin already existed; ensured the super-admin role and active status.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed the internal admin.', error);
  process.exit(1);
});
