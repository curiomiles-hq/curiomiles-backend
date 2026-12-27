import { loadEnv } from '../infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../infrastructure/database/mongoose/connection.js';
import { GeoNamesImporter } from '../infrastructure/geo-import/geonames-importer.js';
import { MongooseAuditLogRepository } from '../infrastructure/database/mongoose/repositories/mongoose-audit-log.repository.js';
import { MongooseImportJobRepository } from '../infrastructure/database/mongoose/repositories/mongoose-import-job.repository.js';

function parseArguments(argv: string[]): {
  countryCode: string;
  dryRun: boolean;
  dataDir?: string;
} {
  let countryCode = '';
  let dryRun = false;
  let dataDir: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--country') {
      countryCode = argv[index + 1] ?? '';
      index += 1;
    } else if (argument === '--dry-run') {
      dryRun = true;
    } else if (argument === '--data-dir') {
      dataDir = argv[index + 1];
      index += 1;
    }
  }
  return { countryCode: countryCode.trim().toUpperCase(), dryRun, dataDir };
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file present; fall through to process.env.
  }
  const { countryCode, dryRun, dataDir } = parseArguments(process.argv.slice(2));
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    process.stdout.write(
      'Usage: npm run geo:import -- --country IN [--dry-run] [--data-dir PATH]\n',
    );
    process.exitCode = 1;
    return;
  }
  const env = loadEnv();
  await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
  const jobs = new MongooseImportJobRepository();
  const auditLogs = new MongooseAuditLogRepository();
  const importer = new GeoNamesImporter(dataDir ?? env.GEONAMES_DATA_DIR, jobs, auditLogs);
  const validation = await importer.validate(countryCode);
  process.stdout.write(
    `Validation for ${countryCode}: ${validation.valid ? 'valid' : 'invalid'} (${validation.files.length} files checked)\n`,
  );
  for (const issue of validation.issues) process.stdout.write(`  error: ${issue}\n`);
  for (const warning of validation.warnings) process.stdout.write(`  warning: ${warning}\n`);
  if (!validation.valid) {
    await disconnectFromDatabase();
    process.exitCode = 1;
    return;
  }
  process.stdout.write(
    `Starting ${dryRun ? 'dry-run ' : ''}GeoNames import for ${countryCode}...\n`,
  );
  const jobId = await importer.runForCountry(countryCode, dryRun, 'cli');
  const job = await jobs.findById(jobId);
  if (!job) {
    process.stdout.write('Import job finished but could not be reloaded.\n');
    process.exitCode = 1;
    await disconnectFromDatabase();
    return;
  }
  const props = job.toProps();
  process.stdout.write(
    `Import ${props.status}: stage=${props.stage} total=${props.totalRecords} processed=${props.processedRecords} inserted=${props.insertedRecords} updated=${props.updatedRecords} skipped=${props.skippedRecords} failed=${props.failedRecords}\n`,
  );
  if (props.errorLog.length > 0) {
    process.stdout.write(`First errors (${props.errorLog.length} logged):\n`);
    for (const error of props.errorLog.slice(0, 10)) {
      process.stdout.write(`  [${error.stage}] ${error.message}\n`);
    }
  }
  if (props.status === 'failed') process.exitCode = 1;
  await disconnectFromDatabase();
}

main().catch(async (error: unknown) => {
  console.error('GeoNames import failed.', error);
  try {
    await disconnectFromDatabase();
  } catch {
    // Ignore disconnect errors during failure handling.
  }
  process.exit(1);
});
