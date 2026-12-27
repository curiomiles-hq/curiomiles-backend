export interface GeoImportValidationFile {
  name: string;
  required: boolean;
  exists: boolean;
  recordCount?: number;
  message?: string;
}

export interface GeoImportValidationReport {
  countryCode: string;
  dataDir: string;
  valid: boolean;
  files: GeoImportValidationFile[];
  issues: string[];
  warnings: string[];
}

export interface GeoImportRunner {
  validate(countryCode: string): Promise<GeoImportValidationReport>;
  run(jobId: string): Promise<void>;
  runForCountry(countryCode: string, dryRun: boolean, createdBy?: string | null): Promise<string>;
}
