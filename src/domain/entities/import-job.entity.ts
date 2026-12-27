import { DomainError } from '../errors/domain.error.js';

export const IMPORT_JOB_STATUSES = [
  'queued',
  'running',
  'completed',
  'completed_with_errors',
  'failed',
] as const;
export type ImportJobStatus = (typeof IMPORT_JOB_STATUSES)[number];

export interface ImportErrorEntry {
  stage: string;
  file?: string;
  line?: number;
  geonameId?: number | null;
  message: string;
  createdAt: string;
}

export interface ImportJobProps {
  id: string;
  source: 'geonames';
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

export interface ImportJobCreateInput {
  countryCode: string;
  dryRun?: boolean;
  retryOf?: string | null;
  createdBy?: string | null;
}

export type ImportJobMutableFields = Partial<
  Pick<
    ImportJobProps,
    | 'status'
    | 'stage'
    | 'totalRecords'
    | 'processedRecords'
    | 'insertedRecords'
    | 'updatedRecords'
    | 'skippedRecords'
    | 'failedRecords'
    | 'stageTotalRecords'
    | 'stageProcessedRecords'
    | 'startTime'
    | 'completionTime'
  >
>;

function normalizeCountryCode(countryCode: unknown): string {
  const code = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new DomainError('Choose a valid country code.', 'IMPORT_COUNTRY_INVALID');
  }
  return code;
}

export class ImportJob {
  private constructor(private readonly props: ImportJobProps) {}

  static create(input: ImportJobCreateInput): ImportJob {
    const now = new Date().toISOString();
    return new ImportJob({
      id: '',
      source: 'geonames',
      countryCode: normalizeCountryCode(input.countryCode),
      dryRun: input.dryRun === true,
      status: 'queued',
      stage: 'queued',
      totalRecords: 0,
      processedRecords: 0,
      insertedRecords: 0,
      updatedRecords: 0,
      skippedRecords: 0,
      failedRecords: 0,
      stageTotalRecords: 0,
      stageProcessedRecords: 0,
      startTime: null,
      completionTime: null,
      errorLog: [],
      retryOf: input.retryOf ?? null,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: ImportJobProps): ImportJob {
    return new ImportJob({ ...props, errorLog: props.errorLog.map((entry) => ({ ...entry })) });
  }

  update(fields: ImportJobMutableFields): ImportJob {
    return new ImportJob({
      ...this.props,
      ...fields,
      updatedAt: new Date().toISOString(),
    });
  }

  get id(): string {
    return this.props.id;
  }

  get countryCode(): string {
    return this.props.countryCode;
  }

  get dryRun(): boolean {
    return this.props.dryRun;
  }

  toProps(): ImportJobProps {
    return { ...this.props, errorLog: this.props.errorLog.map((entry) => ({ ...entry })) };
  }
}
