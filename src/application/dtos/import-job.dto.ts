import type { ImportErrorEntry, ImportJobStatus } from '../../domain/entities/import-job.entity.js';

export interface ImportJobDTO {
  id: string;
  source: string;
  countryCode: string;
  dryRun: boolean;
  status: ImportJobStatus;
  stage: string;
  totalRecords: number;
  processedRecords: number;
  insertedRecords: number;
  updatedRecords: number;
  skippedRecords: number;
  failedRecords: number;
  stageTotalRecords: number;
  stageProcessedRecords: number;
  startTime: string | null;
  completionTime: string | null;
  errorLog: ImportErrorEntry[];
  retryOf: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportJobListMetaDTO {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
