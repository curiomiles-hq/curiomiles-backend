import type {
  ImportErrorEntry,
  ImportJob,
  ImportJobMutableFields,
  ImportJobStatus,
} from '../entities/import-job.entity.js';

export interface ImportJobListQuery {
  page: number;
  limit: number;
  status?: ImportJobStatus;
  countryCode?: string;
}

export interface ImportJobRepository {
  create(job: ImportJob): Promise<ImportJob>;
  update(id: string, fields: ImportJobMutableFields): Promise<ImportJob | null>;
  appendError(id: string, entry: ImportErrorEntry, maxEntries: number): Promise<void>;
  findById(id: string): Promise<ImportJob | null>;
  list(query: ImportJobListQuery): Promise<{ items: ImportJob[]; total: number }>;
  listRecent(limit: number): Promise<ImportJob[]>;
  countFailed(): Promise<number>;
  findRunningByCountry(countryCode: string): Promise<ImportJob | null>;
}
