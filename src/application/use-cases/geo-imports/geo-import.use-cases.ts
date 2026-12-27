import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import type { ImportJobDTO, ImportJobListMetaDTO } from '../../dtos/import-job.dto.js';
import type {
  ImportJobRepository,
  ImportJobListQuery,
} from '../../../domain/repositories/import-job.repository.js';
import type { AuditLogRepository } from '../../../domain/repositories/audit-log.repository.js';
import type { GeoImportRunner, GeoImportValidationReport } from '../../ports/geo-import.port.js';
import { ImportJob } from '../../../domain/entities/import-job.entity.js';
import { toImportJobDTO } from '../../mappers/destination.mapper.js';

function totalPages(total: number, limit: number): number {
  return total === 0 ? 0 : Math.ceil(total / limit);
}

export class ValidateGeoImportUseCase {
  constructor(private readonly runner: GeoImportRunner) {}

  execute(countryCode: string): Promise<GeoImportValidationReport> {
    return this.runner.validate(countryCode.trim().toUpperCase());
  }
}

export class StartGeoImportUseCase {
  constructor(
    private readonly jobs: ImportJobRepository,
    private readonly runner: GeoImportRunner,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(
    input: { countryCode: string; dryRun?: boolean },
    actorId: string | null,
  ): Promise<ImportJobDTO> {
    const job = ImportJob.create({
      countryCode: input.countryCode,
      dryRun: input.dryRun === true,
      createdBy: actorId,
    });
    const running = await this.jobs.findRunningByCountry(job.countryCode);
    if (running) {
      throw new ConflictError(
        'An import for this country is already running.',
        'GEO_IMPORT_IN_PROGRESS',
      );
    }
    const saved = await this.jobs.create(job);
    await this.auditLogs.create({
      actorId,
      action: 'geo_import.started',
      entityType: 'import_job',
      entityId: saved.id,
      summary: `Started ${saved.dryRun ? 'dry-run ' : ''}GeoNames import for ${saved.countryCode}`,
      metadata: { countryCode: saved.countryCode, dryRun: saved.dryRun },
    });
    setImmediate(() => {
      void this.runner.run(saved.id).catch(() => undefined);
    });
    return toImportJobDTO(saved);
  }
}

export class ListGeoImportsUseCase {
  constructor(private readonly jobs: ImportJobRepository) {}

  async execute(
    query: ImportJobListQuery,
  ): Promise<{ data: ImportJobDTO[]; meta: ImportJobListMetaDTO }> {
    const result = await this.jobs.list(query);
    return {
      data: result.items.map(toImportJobDTO),
      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: totalPages(result.total, query.limit),
      },
    };
  }
}

export class GetGeoImportUseCase {
  constructor(private readonly jobs: ImportJobRepository) {}

  async execute(id: string): Promise<ImportJobDTO> {
    const job = await this.jobs.findById(id);
    if (!job) {
      throw new NotFoundError('Import job not found.', 'IMPORT_JOB_NOT_FOUND');
    }
    return toImportJobDTO(job);
  }
}

export class RetryGeoImportUseCase {
  constructor(
    private readonly jobs: ImportJobRepository,
    private readonly runner: GeoImportRunner,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(id: string, actorId: string | null): Promise<ImportJobDTO> {
    const original = await this.jobs.findById(id);
    if (!original) {
      throw new NotFoundError('Import job not found.', 'IMPORT_JOB_NOT_FOUND');
    }
    const originalProps = original.toProps();
    if (originalProps.status !== 'failed' && originalProps.status !== 'completed_with_errors') {
      throw new ValidationError(
        'Only failed or partially completed import jobs can be retried.',
        'IMPORT_JOB_NOT_RETRYABLE',
      );
    }
    const running = await this.jobs.findRunningByCountry(originalProps.countryCode);
    if (running) {
      throw new ConflictError(
        'An import for this country is already running.',
        'GEO_IMPORT_IN_PROGRESS',
      );
    }
    const retry = ImportJob.create({
      countryCode: originalProps.countryCode,
      dryRun: originalProps.dryRun,
      retryOf: originalProps.id,
      createdBy: actorId,
    });
    const saved = await this.jobs.create(retry);
    await this.auditLogs.create({
      actorId,
      action: 'geo_import.retried',
      entityType: 'import_job',
      entityId: saved.id,
      summary: `Retried GeoNames import ${originalProps.id} for ${originalProps.countryCode}`,
      metadata: { retryOf: originalProps.id, countryCode: originalProps.countryCode },
    });
    setImmediate(() => {
      void this.runner.run(saved.id).catch(() => undefined);
    });
    return toImportJobDTO(saved);
  }
}
