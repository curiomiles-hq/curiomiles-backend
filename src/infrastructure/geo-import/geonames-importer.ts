import { execFile, spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { access, constants as fsConstants, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { AnyBulkWriteOperation } from 'mongoose';
import type {
  GeoImportRunner,
  GeoImportValidationFile,
  GeoImportValidationReport,
} from '../../application/ports/geo-import.port.js';
import { ImportJob } from '../../domain/entities/import-job.entity.js';
import { normalizeGeoText, tokenizeGeoText } from '../../domain/services/geo-text.js';
import type { AuditLogRepository } from '../../domain/repositories/audit-log.repository.js';
import type { ImportJobRepository } from '../../domain/repositories/import-job.repository.js';
import { GeoFeatureClassModel } from '../database/mongoose/models/geo-feature-class.model.js';
import { GeoFeatureCodeModel } from '../database/mongoose/models/geo-feature-code.model.js';
import { GeoPlaceModel } from '../database/mongoose/models/geo-place.model.js';
import { GeoPlaceNameModel } from '../database/mongoose/models/geo-place-name.model.js';
import { GeoPlaceRelationModel } from '../database/mongoose/models/geo-place-relation.model.js';
import { CountryModel } from '../database/mongoose/models/country.model.js';

const execFileAsync = promisify(execFile);

const BATCH_SIZE = 1000;
const MAX_ERROR_LOG = 100;

const REQUIRED_FILES = [
  'countryInfo.txt',
  'admin1CodesASCII.txt',
  'admin2Codes.txt',
  'featureCodes_en.txt',
];
const OPTIONAL_FILES = [
  'alternateNamesV2.zip',
  'hierarchy.zip',
  'timeZones.txt',
  'iso-languagecodes.txt',
];

const FEATURE_CLASS_NAMES: Record<string, { name: string; description: string }> = {
  A: {
    name: 'Administrative Division',
    description: 'Country, state, region, or other administrative division.',
  },
  H: { name: 'Stream, Lake', description: 'Streams, lakes, and other hydrographic features.' },
  L: { name: 'Parks, Area', description: 'Parks, reserves, and other area features.' },
  P: { name: 'City, Village', description: 'Cities, towns, villages, and other populated places.' },
  R: { name: 'Road, Railroad', description: 'Roads, railroads, and other transportation routes.' },
  S: { name: 'Spot, Building, Farm', description: 'Buildings, farms, and other spot features.' },
  T: {
    name: 'Mountain, Hill, Rock',
    description: 'Mountains, hills, rocks, and other terrain features.',
  },
  U: { name: 'Undersea', description: 'Undersea and marine features.' },
  V: { name: 'Forest, Heath', description: 'Forests, heaths, and vegetation features.' },
};

interface CountryInfo {
  code: string;
  iso3: string;
  isoNumeric: string;
  name: string;
  capital: string;
  continent: string;
  currencyCode: string;
  currencyName: string;
  phoneCode: string;
  population: number;
  areaSqKm: number;
  languages: string[];
  neighbours: string[];
  geonameId: number | null;
  languageNames: string[];
  timezones: string[];
}

interface AdminAreaInfo {
  code: string;
  name: string;
  asciiName: string;
  geonameId: number;
}

interface PlaceBatchOperation {
  geonameId: number;
  fields: Record<string, unknown>;
}

interface AlternateNameRow {
  alternateNameId: number;
  geonameId: number;
  name: string;
  normalizedName: string;
  nameTokens: string[];
  languageCode: string;
  isPreferred: boolean;
  isShort: boolean;
  isColloquial: boolean;
  isHistoric: boolean;
}

function parseInteger(value: string | undefined, fallback = 0): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseNullableInteger(value: string | undefined): number | null {
  if (!value || !value.trim()) return null;
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseNumber(value: string | undefined): number {
  if (!value || !value.trim()) return 0;
  const parsed = Number.parseFloat(value.trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseCoordinate(value: string | undefined): number {
  if (!value || !value.trim()) return Number.NaN;
  const parsed = Number.parseFloat(value.trim());
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function* linesFromStream(stream: NodeJS.ReadableStream): AsyncGenerator<string> {
  stream.setEncoding('utf8');
  let buffer = '';
  let firstLine = true;
  const stripBom = (value: string): string => {
    if (firstLine && value.charCodeAt(0) === 0xfeff) {
      firstLine = false;
      return value.slice(1);
    }
    firstLine = false;
    return value;
  };
  for await (const chunk of stream as AsyncIterable<string>) {
    buffer += chunk;
    let newlineIndex = buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      let line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      yield stripBom(line);
      newlineIndex = buffer.indexOf('\n');
    }
  }
  if (buffer.length > 0) {
    let line = buffer;
    if (line.endsWith('\r')) line = line.slice(0, -1);
    yield stripBom(line);
  }
}

async function* readTextLines(path: string): AsyncGenerator<string> {
  const stream = createReadStream(path, { encoding: 'utf8' });
  try {
    yield* linesFromStream(stream);
  } finally {
    stream.destroy();
  }
}

async function* readZipLines(zipPath: string, entryName: string): AsyncGenerator<string> {
  const child = spawn('unzip', ['-p', zipPath, entryName], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk;
  });
  let closedIntentionally = false;
  let settled = false;
  const exitPromise = new Promise<void>((resolve, reject) => {
    child.on('error', (error) => {
      settled = true;
      if (closedIntentionally) {
        resolve();
      } else {
        reject(new Error(`Could not run unzip: ${error.message}`));
      }
    });
    child.on('close', (code) => {
      settled = true;
      if (code === 0 || closedIntentionally) {
        resolve();
      } else {
        reject(new Error(`unzip exited with code ${code}: ${stderr.trim()}`));
      }
    });
  });
  void exitPromise.catch(() => undefined);
  try {
    yield* linesFromStream(child.stdout);
    await exitPromise;
  } finally {
    if (!settled) {
      closedIntentionally = true;
      child.stdout.destroy();
      child.kill();
    }
  }
}

async function listZipEntries(zipPath: string): Promise<string[]> {
  const result = await execFileAsync('unzip', ['-Z1', zipPath], {
    maxBuffer: 4 * 1024 * 1024,
  });
  return result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export class GeoNamesImporter implements GeoImportRunner {
  private readonly dataDir: string;

  constructor(
    dataDir: string,
    private readonly jobs: ImportJobRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {
    this.dataDir = dataDir;
  }

  private countryZip(countryCode: string): string {
    return `${countryCode}.zip`;
  }

  private countryText(countryCode: string): string {
    return this.countryZip(countryCode).replace('.zip', '.txt');
  }

  async validate(countryCodeInput: string): Promise<GeoImportValidationReport> {
    const countryCode = countryCodeInput.trim().toUpperCase();
    const files: GeoImportValidationFile[] = [];
    const issues: string[] = [];
    const warnings: string[] = [];
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return {
        countryCode,
        dataDir: this.dataDir,
        valid: false,
        files,
        issues: ['Country code must be a two-letter ISO code.'],
        warnings,
      };
    }
    const expected = [
      ...REQUIRED_FILES.map((name) => ({ name, required: true })),
      { name: this.countryZip(countryCode), required: true },
      ...OPTIONAL_FILES.map((name) => ({ name, required: false })),
    ];
    for (const item of expected) {
      const path = join(this.dataDir, item.name);
      const fileExists = await exists(path);
      const file: GeoImportValidationFile = {
        name: item.name,
        required: item.required,
        exists: fileExists,
      };
      if (!fileExists) {
        if (item.required) {
          issues.push(`Missing required file: ${item.name}`);
        } else {
          warnings.push(`Optional file is missing and will be skipped: ${item.name}`);
        }
        files.push(file);
        continue;
      }
      try {
        const info = await stat(path);
        if (info.size === 0) {
          issues.push(`File is empty: ${item.name}`);
        }
        if (item.name.endsWith('.zip')) {
          const entries = await listZipEntries(path);
          const entryName =
            item.name === `${countryCode}.zip`
              ? this.countryText(countryCode)
              : item.name === 'hierarchy.zip'
                ? 'hierarchy.txt'
                : 'alternateNamesV2.txt';
          if (!entries.includes(entryName)) {
            issues.push(`${item.name} does not contain ${entryName}`);
          }
          if (item.name === `${countryCode}.zip` && entries.includes(entryName)) {
            let count = 0;
            for await (const line of readZipLines(path, entryName)) {
              if (!line.trim()) continue;
              count += 1;
              if (count === 1) {
                const columns = line.split('\t');
                if (columns.length < 19) {
                  issues.push(`${entryName} does not look like a GeoNames country dump.`);
                }
              }
              if (count >= 5) break;
            }
          }
          if (item.name === 'hierarchy.zip' && entries.includes('hierarchy.txt')) {
            for await (const line of readZipLines(path, 'hierarchy.txt')) {
              if (!line.trim()) continue;
              const columns = line.split('\t');
              if (
                columns.length < 3 ||
                !/^\d+$/.test((columns[0] ?? '').trim()) ||
                !/^\d+$/.test((columns[1] ?? '').trim()) ||
                !/^[A-Za-z0-9 ._-]+$/.test((columns[2] ?? '').trim())
              ) {
                issues.push(
                  'hierarchy.txt does not have the expected parentId, childId, type columns.',
                );
              }
              break;
            }
          }
        } else {
          let count = 0;
          let firstLine = true;
          for await (const line of readTextLines(path)) {
            if (!line.trim() || line.startsWith('#')) continue;
            if (
              (item.name === 'timeZones.txt' || item.name === 'iso-languagecodes.txt') &&
              firstLine
            ) {
              firstLine = false;
              continue;
            }
            firstLine = false;
            count += 1;
          }
          file.recordCount = count;
          if (item.name === 'countryInfo.txt') {
            const expectedPrefix = `${countryCode}\t`;
            const hasCountry = await this.countryExistsInInfo(expectedPrefix);
            if (!hasCountry) {
              issues.push(`countryInfo.txt has no entry for ${countryCode}.`);
            }
          }
        }
      } catch (error) {
        issues.push(
          `Could not read ${item.name}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      files.push(file);
    }
    return {
      countryCode,
      dataDir: this.dataDir,
      valid: issues.length === 0,
      files,
      issues,
      warnings,
    };
  }

  private async countryExistsInInfo(prefix: string): Promise<boolean> {
    const path = join(this.dataDir, 'countryInfo.txt');
    for await (const line of readTextLines(path)) {
      if (!line.trim() || line.startsWith('#')) continue;
      if (line.startsWith(prefix)) return true;
    }
    return false;
  }

  async runForCountry(
    countryCode: string,
    dryRun: boolean,
    createdBy?: string | null,
  ): Promise<string> {
    const job = ImportJob.create({ countryCode, dryRun, createdBy });
    const saved = await this.jobs.create(job);
    await this.run(saved.id);
    return saved.id;
  }

  private async recordError(
    jobId: string,
    entry: {
      stage: string;
      file?: string;
      line?: number;
      geonameId?: number | null;
      message: string;
    },
  ): Promise<void> {
    await this.jobs.appendError(
      jobId,
      { ...entry, createdAt: new Date().toISOString() },
      MAX_ERROR_LOG,
    );
  }

  async run(jobId: string): Promise<void> {
    const existing = await this.jobs.findById(jobId);
    if (!existing) return;
    const initial = existing.toProps();
    if (
      initial.status === 'running' ||
      initial.status === 'completed' ||
      initial.status === 'completed_with_errors'
    ) {
      return;
    }
    const countryCode = initial.countryCode;
    const dryRun = initial.dryRun;
    const startedAt = new Date().toISOString();
    const state = {
      jobId,
      countryCode,
      dryRun,
      totalRecords: 0,
      processedRecords: 0,
      insertedRecords: 0,
      updatedRecords: 0,
      skippedRecords: 0,
      failedRecords: 0,
      stageTotalRecords: 0,
      stageProcessedRecords: 0,
      errors: 0,
    };
    await this.jobs.update(jobId, {
      status: 'running',
      stage: 'validating',
      startTime: startedAt,
    });

    try {
      const validation = await this.validate(countryCode);
      if (!validation.valid) {
        for (const issue of validation.issues) {
          await this.recordError(jobId, { stage: 'validation', message: issue });
        }
        await this.jobs.update(jobId, {
          status: 'failed',
          stage: 'validation_failed',
          completionTime: new Date().toISOString(),
          failedRecords: validation.issues.length,
        });
        await this.auditLogs.create({
          actorId: initial.createdBy,
          action: 'geo_import.failed',
          entityType: 'import_job',
          entityId: jobId,
          summary: `GeoNames import validation failed for ${countryCode}`,
          metadata: { countryCode },
        });
        return;
      }

      const { country, featureClasses, featureCodes, admin1Map, admin2Map } =
        await this.loadMetadata(countryCode);
      if (!dryRun) {
        await this.writeMetadata(country, featureClasses, featureCodes);
      }

      const countryZipPath = join(this.dataDir, this.countryZip(countryCode));
      const countryEntry = this.countryText(countryCode);
      let totalLines = 0;
      for await (const line of readZipLines(countryZipPath, countryEntry)) {
        if (line.trim()) totalLines += 1;
      }
      await this.jobs.update(jobId, {
        stage: 'places',
        totalRecords: totalLines,
        stageTotalRecords: totalLines,
      });

      const indiaGeonameIds = new Set<number>();
      let pendingBatch: PlaceBatchOperation[] = [];
      let batchLineCount = 0;
      let lineNumber = 0;
      let pendingErrors: Array<{
        stage: string;
        file?: string;
        line?: number;
        geonameId?: number | null;
        message: string;
      }> = [];

      const flushPlaceBatch = async () => {
        if (pendingBatch.length === 0 || dryRun) {
          pendingBatch = [];
          batchLineCount = 0;
          return;
        }
        const operations: AnyBulkWriteOperation[] = pendingBatch.map((operation) => ({
          updateOne: {
            filter: { geonameId: operation.geonameId },
            update: {
              $set: operation.fields,
              $setOnInsert: { verificationStatus: 'unverified' },
            },
            upsert: true,
          },
        }));
        try {
          const result = await GeoPlaceModel.bulkWrite(operations, { ordered: false });
          state.insertedRecords += result.upsertedCount;
          state.updatedRecords += result.matchedCount;
        } catch (error) {
          const bulkError = error as {
            result?: {
              upsertedCount?: number;
              matchedCount?: number;
              writeErrors?: Array<{ errmsg?: string; index?: number }>;
            };
            message?: string;
          };
          state.insertedRecords += bulkError.result?.upsertedCount ?? 0;
          state.updatedRecords += bulkError.result?.matchedCount ?? 0;
          const writeErrors = bulkError.result?.writeErrors ?? [];
          if (writeErrors.length === 0) {
            pendingErrors.push({
              stage: 'places',
              file: countryEntry,
              message: bulkError.message ?? 'Bulk write failed.',
            });
            state.failedRecords += pendingBatch.length;
          } else {
            state.failedRecords += writeErrors.length;
            for (const writeError of writeErrors.slice(0, 5)) {
              pendingErrors.push({
                stage: 'places',
                file: countryEntry,
                message: writeError.errmsg ?? 'Bulk write failed for a place record.',
              });
            }
          }
        }
        if (pendingErrors.length > 0) {
          for (const errorEntry of pendingErrors.slice(0, 10)) {
            await this.recordError(jobId, errorEntry);
            state.errors += 1;
          }
          pendingErrors = pendingErrors.slice(10);
        }
        pendingBatch = [];
        batchLineCount = 0;
      };

      for await (const line of readZipLines(countryZipPath, countryEntry)) {
        if (!line.trim()) continue;
        lineNumber += 1;
        state.processedRecords += 1;
        state.stageProcessedRecords += 1;
        const columns = line.split('\t');
        if (columns.length < 19) {
          state.failedRecords += 1;
          pendingErrors.push({
            stage: 'places',
            file: countryEntry,
            line: lineNumber,
            message: `Malformed row: expected 19 columns, got ${columns.length}.`,
          });
          if (state.processedRecords % BATCH_SIZE === 0) {
            await flushPlaceBatch();
          }
          continue;
        }
        const geonameId = parseNullableInteger(columns[0]);
        const name = (columns[1] ?? '').trim();
        const asciiName = (columns[2] ?? '').trim() || name;
        const latitude = parseCoordinate(columns[4]);
        const longitude = parseCoordinate(columns[5]);
        const featureClass = (columns[6] ?? '').trim().toUpperCase();
        const featureCode = (columns[7] ?? '').trim().toUpperCase();
        const rowCountryCode = (columns[8] ?? '').trim().toUpperCase();
        if (!geonameId || geonameId <= 0 || !name) {
          state.failedRecords += 1;
          pendingErrors.push({
            stage: 'places',
            file: countryEntry,
            line: lineNumber,
            geonameId,
            message: 'Missing or invalid geonameid/name.',
          });
          continue;
        }
        if (rowCountryCode !== countryCode) {
          state.skippedRecords += 1;
          continue;
        }
        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180 ||
          !/^[A-Z]$/.test(featureClass) ||
          !featureCode
        ) {
          state.failedRecords += 1;
          pendingErrors.push({
            stage: 'places',
            file: countryEntry,
            line: lineNumber,
            geonameId,
            message: 'Invalid coordinates, feature class, or feature code.',
          });
          continue;
        }
        indiaGeonameIds.add(geonameId);
        const rawAdmin1 = (columns[10] ?? '').trim();
        const admin1Code = rawAdmin1 === '00' ? '' : rawAdmin1;
        const admin2Code = (columns[11] ?? '').trim();
        const admin3Code = (columns[12] ?? '').trim();
        const admin4Code = (columns[13] ?? '').trim();
        const admin1Info = admin1Code ? admin1Map.get(admin1Code) : undefined;
        const admin2Info = admin2Code ? admin2Map.get(`${admin1Code}.${admin2Code}`) : undefined;
        const normalizedName = normalizeGeoText(name) || name.toLowerCase();
        const normalizedAsciiName = normalizeGeoText(asciiName) || asciiName.toLowerCase();
        const nameTokens = Array.from(
          new Set([...tokenizeGeoText(name), ...tokenizeGeoText(asciiName)]),
        );
        pendingBatch.push({
          geonameId,
          fields: {
            name,
            asciiName,
            normalizedName,
            normalizedAsciiName,
            nameTokens,
            featureClass,
            featureCode,
            countryCode,
            admin1Code,
            admin2Code,
            admin3Code,
            admin4Code,
            admin1Name: admin1Info?.name ?? '',
            admin2Name: admin2Info?.name ?? '',
            latitude,
            longitude,
            location: { type: 'Point', coordinates: [longitude, latitude] },
            elevation: parseNullableInteger(columns[15]),
            population: Math.max(0, parseInteger(columns[14])),
            timezone: (columns[17] ?? '').trim(),
            modificationDate: /^\d{4}-\d{2}-\d{2}$/.test((columns[18] ?? '').trim())
              ? columns[18]!.trim()
              : null,
            dataSource: 'geonames',
            sourceFile: countryEntry,
            importJobId: jobId,
          },
        });
        batchLineCount += 1;
        if (batchLineCount >= BATCH_SIZE) {
          await flushPlaceBatch();
          await this.jobs.update(jobId, {
            totalRecords: totalLines,
            processedRecords: state.processedRecords,
            insertedRecords: state.insertedRecords,
            updatedRecords: state.updatedRecords,
            skippedRecords: state.skippedRecords,
            failedRecords: state.failedRecords,
            stageTotalRecords: totalLines,
            stageProcessedRecords: state.processedRecords,
          });
        }
      }
      await flushPlaceBatch();
      if (pendingErrors.length > 0) {
        for (const errorEntry of pendingErrors.slice(0, 20)) {
          await this.recordError(jobId, errorEntry);
          state.errors += 1;
        }
        pendingErrors = [];
      }
      await this.jobs.update(jobId, {
        processedRecords: state.processedRecords,
        insertedRecords: state.insertedRecords,
        updatedRecords: state.updatedRecords,
        skippedRecords: state.skippedRecords,
        failedRecords: state.failedRecords,
        stage: 'alternate_names',
      });

      // Alternate names for the imported country only.
      const alternateZipPath = join(this.dataDir, 'alternateNamesV2.zip');
      if (await exists(alternateZipPath)) {
        let alternateBatch: AlternateNameRow[] = [];
        let alternateLine = 0;
        let alterNamesProcessed = 0;
        const flushAlternateBatch = async () => {
          if (alternateBatch.length === 0) return;
          if (dryRun) {
            alternateBatch = [];
            return;
          }
          const geonameIds = Array.from(new Set(alternateBatch.map((row) => row.geonameId)));
          const places = await GeoPlaceModel.find({
            geonameId: { $in: geonameIds },
          })
            .select({ _id: 1, geonameId: 1 })
            .lean<Array<{ _id: { toString(): string }; geonameId: number }>>();
          const placeIdByGeoname = new Map(
            places.map((place) => [place.geonameId, place._id.toString()]),
          );
          const operations: AnyBulkWriteOperation[] = [];
          for (const row of alternateBatch) {
            const geoPlaceId = placeIdByGeoname.get(row.geonameId);
            if (!geoPlaceId) continue;
            operations.push({
              updateOne: {
                filter: { alternateNameId: row.alternateNameId },
                update: {
                  $set: {
                    geonameId: row.geonameId,
                    geoPlaceId,
                    name: row.name,
                    normalizedName: row.normalizedName,
                    nameTokens: row.nameTokens,
                    languageCode: row.languageCode,
                    isPreferred: row.isPreferred,
                    isShort: row.isShort,
                    isColloquial: row.isColloquial,
                    isHistoric: row.isHistoric,
                    sourceFile: 'alternateNamesV2.txt',
                  },
                },
                upsert: true,
              },
            });
          }
          if (operations.length > 0) {
            try {
              await GeoPlaceNameModel.bulkWrite(operations, { ordered: false });
            } catch (error) {
              state.failedRecords += 1;
              await this.recordError(jobId, {
                stage: 'alternate_names',
                file: 'alternateNamesV2.txt',
                message:
                  error instanceof Error ? error.message : 'Alternate names bulk write failed.',
              });
            }
          }
          alternateBatch = [];
        };
        for await (const line of readZipLines(alternateZipPath, 'alternateNamesV2.txt')) {
          alternateLine += 1;
          if (!line.trim()) continue;
          const columns = line.split('\t');
          if (columns.length < 4) continue;
          const geonameId = parseNullableInteger(columns[1]);
          if (!geonameId || !indiaGeonameIds.has(geonameId)) continue;
          const alternateNameId = parseNullableInteger(columns[0]);
          const name = (columns[3] ?? '').trim();
          if (!alternateNameId || !name) continue;
          const normalizedName = normalizeGeoText(name);
          if (!normalizedName) continue;
          if (!dryRun) {
            alternateBatch.push({
              alternateNameId,
              geonameId,
              name,
              normalizedName,
              nameTokens: tokenizeGeoText(name),
              languageCode: (columns[2] ?? '').trim().toLowerCase(),
              isPreferred: columns[4]?.trim() === '1',
              isShort: columns[5]?.trim() === '1',
              isColloquial: columns[6]?.trim() === '1',
              isHistoric: columns[7]?.trim() === '1',
            });
            if (alternateBatch.length >= BATCH_SIZE) {
              await flushAlternateBatch();
            }
          }
          alterNamesProcessed += 1;
          if (alterNamesProcessed % 20000 === 0) {
            await this.jobs.update(jobId, {
              stage: 'alternate_names',
              stageProcessedRecords: alternateLine,
            });
          }
        }
        await flushAlternateBatch();
        await this.jobs.update(jobId, {
          stage: 'alternate_names',
          stageProcessedRecords: alternateLine,
        });
      }

      await this.jobs.update(jobId, { stage: 'relations' });
      if (!dryRun) {
        await this.importAdminRelations(country, admin1Map, admin2Map);
        const hierarchyZipPath = join(this.dataDir, 'hierarchy.zip');
        if (await exists(hierarchyZipPath)) {
          await this.importHierarchyRelations(hierarchyZipPath, indiaGeonameIds);
        }
      }

      const now = new Date().toISOString();
      const status =
        state.failedRecords > 0 || state.errors > 0 ? 'completed_with_errors' : 'completed';
      await this.jobs.update(jobId, {
        status,
        stage: 'completed',
        totalRecords: totalLines,
        processedRecords: state.processedRecords,
        insertedRecords: state.insertedRecords,
        updatedRecords: state.updatedRecords,
        skippedRecords: state.skippedRecords,
        failedRecords: state.failedRecords,
        stageTotalRecords: totalLines,
        stageProcessedRecords: state.processedRecords,
        completionTime: now,
      });
      await this.auditLogs.create({
        actorId: initial.createdBy,
        action: 'geo_import.completed',
        entityType: 'import_job',
        entityId: jobId,
        summary: `${dryRun ? 'Dry-run ' : ''}GeoNames import for ${countryCode} finished with ${state.insertedRecords} inserted and ${state.updatedRecords} updated places.`,
        metadata: {
          countryCode,
          dryRun,
          totalRecords: totalLines,
          processedRecords: state.processedRecords,
          failedRecords: state.failedRecords,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.recordError(jobId, { stage: 'fatal', message });
      await this.jobs.update(jobId, {
        status: 'failed',
        stage: 'failed',
        completionTime: new Date().toISOString(),
      });
      await this.auditLogs.create({
        actorId: initial.createdBy,
        action: 'geo_import.failed',
        entityType: 'import_job',
        entityId: jobId,
        summary: `GeoNames import for ${countryCode} failed.`,
        metadata: { countryCode, dryRun },
      });
    }
  }

  private async loadMetadata(countryCode: string): Promise<{
    country: CountryInfo;
    featureClasses: Array<{ code: string; name: string; description: string }>;
    featureCodes: Array<{
      classCode: string;
      code: string;
      fullCode: string;
      name: string;
      description: string;
    }>;
    admin1Map: Map<string, AdminAreaInfo>;
    admin2Map: Map<string, AdminAreaInfo>;
  }> {
    const languageLookup = new Map<string, string>();
    const languagePath = join(this.dataDir, 'iso-languagecodes.txt');
    if (await exists(languagePath)) {
      let first = true;
      for await (const line of readTextLines(languagePath)) {
        if (!line.trim()) continue;
        if (first) {
          first = false;
          continue;
        }
        const columns = line.split('\t');
        const name = (columns[3] ?? '').trim();
        if (!name) continue;
        for (const code of [columns[0], columns[1], columns[2]]) {
          const normalizedCode = (code ?? '').trim().toLowerCase();
          if (normalizedCode) languageLookup.set(normalizedCode, name);
        }
      }
    }

    const timezones: string[] = [];
    const timezonePath = join(this.dataDir, 'timeZones.txt');
    if (await exists(timezonePath)) {
      let first = true;
      for await (const line of readTextLines(timezonePath)) {
        if (!line.trim()) continue;
        if (first) {
          first = false;
          continue;
        }
        const columns = line.split('\t');
        if ((columns[0] ?? '').trim().toUpperCase() === countryCode) {
          const timezone = (columns[1] ?? '').trim();
          if (timezone && !timezones.includes(timezone)) timezones.push(timezone);
        }
      }
    }

    let country: CountryInfo | null = null;
    for await (const line of readTextLines(join(this.dataDir, 'countryInfo.txt'))) {
      if (!line.trim() || line.startsWith('#')) continue;
      const columns = line.split('\t');
      if ((columns[0] ?? '').trim().toUpperCase() !== countryCode) continue;
      const languageCodes = (columns[15] ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const languageNames: string[] = [];
      for (const code of languageCodes) {
        const base = code.split('-')[0]?.toLowerCase() ?? '';
        const name = languageLookup.get(base) ?? languageLookup.get(code.toLowerCase());
        if (name && !languageNames.includes(name)) languageNames.push(name);
      }
      country = {
        code: countryCode,
        iso3: (columns[1] ?? '').trim(),
        isoNumeric: (columns[2] ?? '').trim(),
        name: (columns[4] ?? '').trim(),
        capital: (columns[5] ?? '').trim(),
        continent: (columns[8] ?? '').trim(),
        currencyCode: (columns[10] ?? '').trim(),
        currencyName: (columns[11] ?? '').trim(),
        phoneCode: (columns[12] ?? '').trim(),
        population: Math.max(0, parseInteger(columns[7])),
        areaSqKm: parseNumber(columns[6]),
        languages: languageCodes,
        languageNames,
        neighbours: (columns[17] ?? '')
          .split(',')
          .map((item) => item.trim().toUpperCase())
          .filter(Boolean),
        geonameId: parseNullableInteger(columns[16]),
        timezones,
      };
      break;
    }
    if (!country) {
      throw new Error(`Country ${countryCode} was not found in countryInfo.txt.`);
    }

    const featureCodes: Array<{
      classCode: string;
      code: string;
      fullCode: string;
      name: string;
      description: string;
    }> = [];
    const classCodes = new Set<string>();
    for await (const line of readTextLines(join(this.dataDir, 'featureCodes_en.txt'))) {
      if (!line.trim()) continue;
      const columns = line.split('\t');
      const fullCode = (columns[0] ?? '').trim();
      const [classCode, ...rest] = fullCode.split('.');
      const code = rest.join('.');
      if (!classCode || !code || !/^[A-Z]$/.test(classCode)) continue;
      const name = (columns[1] ?? '').trim();
      if (!name) continue;
      classCodes.add(classCode);
      featureCodes.push({
        classCode,
        code,
        fullCode,
        name,
        description: (columns[2] ?? '').trim(),
      });
    }
    const featureClasses = Array.from(classCodes)
      .sort()
      .map((code) => ({
        code,
        name: FEATURE_CLASS_NAMES[code]?.name ?? code,
        description: FEATURE_CLASS_NAMES[code]?.description ?? '',
      }));

    const admin1Map = new Map<string, AdminAreaInfo>();
    for await (const line of readTextLines(join(this.dataDir, 'admin1CodesASCII.txt'))) {
      if (!line.trim()) continue;
      const columns = line.split('\t');
      const codeParts = (columns[0] ?? '').trim().split('.');
      if (codeParts.length < 2 || codeParts[0]?.toUpperCase() !== countryCode) continue;
      const admin1Code = codeParts[1] ?? '';
      const geonameId = parseNullableInteger(columns[3]);
      if (!admin1Code || !geonameId) continue;
      admin1Map.set(admin1Code, {
        code: admin1Code,
        name: (columns[1] ?? '').trim(),
        asciiName: (columns[2] ?? '').trim(),
        geonameId,
      });
    }

    const admin2Map = new Map<string, AdminAreaInfo>();
    for await (const line of readTextLines(join(this.dataDir, 'admin2Codes.txt'))) {
      if (!line.trim()) continue;
      const columns = line.split('\t');
      const codeParts = (columns[0] ?? '').trim().split('.');
      if (codeParts.length < 3 || codeParts[0]?.toUpperCase() !== countryCode) continue;
      const admin1Code = codeParts[1] ?? '';
      const admin2Code = codeParts.slice(2).join('.');
      const geonameId = parseNullableInteger(columns[3]);
      if (!admin1Code || !admin2Code || !geonameId) continue;
      admin2Map.set(`${admin1Code}.${admin2Code}`, {
        code: admin2Code,
        name: (columns[1] ?? '').trim(),
        asciiName: (columns[2] ?? '').trim(),
        geonameId,
      });
    }
    return { country, featureClasses, featureCodes, admin1Map, admin2Map };
  }

  private async writeMetadata(
    country: CountryInfo,
    featureClasses: Array<{ code: string; name: string; description: string }>,
    featureCodes: Array<{
      classCode: string;
      code: string;
      fullCode: string;
      name: string;
      description: string;
    }>,
  ): Promise<void> {
    await CountryModel.updateOne(
      { code: country.code },
      {
        $set: {
          iso3: country.iso3,
          isoNumeric: country.isoNumeric,
          name: country.name,
          capital: country.capital,
          continent: country.continent,
          currencyCode: country.currencyCode,
          currencyName: country.currencyName,
          phoneCode: country.phoneCode,
          population: country.population,
          areaSqKm: country.areaSqKm,
          languages: country.languages,
          languageNames: country.languageNames,
          neighbours: country.neighbours,
          timezones: country.timezones,
          geonameId: country.geonameId,
          sourceFile: 'countryInfo.txt',
        },
      },
      { upsert: true },
    );
    if (featureClasses.length > 0) {
      await GeoFeatureClassModel.bulkWrite(
        featureClasses.map((item) => ({
          updateOne: {
            filter: { code: item.code },
            update: { $set: item },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
    if (featureCodes.length > 0) {
      await GeoFeatureCodeModel.bulkWrite(
        featureCodes.map((item) => ({
          updateOne: {
            filter: { fullCode: item.fullCode },
            update: { $set: item },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
  }

  private async importAdminRelations(
    country: CountryInfo,
    admin1Map: Map<string, AdminAreaInfo>,
    admin2Map: Map<string, AdminAreaInfo>,
  ): Promise<void> {
    const geonameIds = new Set<number>();
    if (country.geonameId) geonameIds.add(country.geonameId);
    for (const info of admin1Map.values()) geonameIds.add(info.geonameId);
    for (const info of admin2Map.values()) geonameIds.add(info.geonameId);
    const places = await GeoPlaceModel.find({
      geonameId: { $in: Array.from(geonameIds) },
    })
      .select({ _id: 1, geonameId: 1 })
      .lean<Array<{ _id: { toString(): string }; geonameId: number }>>();
    const placeIdByGeoname = new Map(
      places.map((place) => [place.geonameId, place._id.toString()]),
    );
    const operations: AnyBulkWriteOperation[] = [];
    const countryPlaceId = country.geonameId ? placeIdByGeoname.get(country.geonameId) : undefined;
    if (countryPlaceId) {
      for (const admin1 of admin1Map.values()) {
        const admin1PlaceId = placeIdByGeoname.get(admin1.geonameId);
        if (!admin1PlaceId || admin1PlaceId === countryPlaceId) continue;
        operations.push({
          updateOne: {
            filter: {
              fromPlaceId: admin1PlaceId,
              toPlaceId: countryPlaceId,
              relationType: 'admin_parent',
            },
            update: { $setOnInsert: { source: 'admin1CodesASCII.txt' } },
            upsert: true,
          },
        });
      }
    }
    for (const [key, admin2] of admin2Map.entries()) {
      const admin1Code = key.split('.')[0] ?? '';
      const admin1 = admin1Map.get(admin1Code);
      if (!admin1) continue;
      const admin2PlaceId = placeIdByGeoname.get(admin2.geonameId);
      const admin1PlaceId = placeIdByGeoname.get(admin1.geonameId);
      if (!admin2PlaceId || !admin1PlaceId) continue;
      operations.push({
        updateOne: {
          filter: {
            fromPlaceId: admin2PlaceId,
            toPlaceId: admin1PlaceId,
            relationType: 'admin_parent',
          },
          update: { $setOnInsert: { source: 'admin2Codes.txt' } },
          upsert: true,
        },
      });
    }
    if (operations.length > 0) {
      await GeoPlaceRelationModel.bulkWrite(operations, { ordered: false });
    }
  }

  private async importHierarchyRelations(
    hierarchyZipPath: string,
    countryGeonameIds: Set<number>,
  ): Promise<void> {
    const pairs = new Map<string, { childId: number; parentId: number; relationType: string }>();
    for await (const line of readZipLines(hierarchyZipPath, 'hierarchy.txt')) {
      if (!line.trim()) continue;
      const columns = line.split('\t');
      const parentId = parseNullableInteger(columns[0]);
      const childId = parseNullableInteger(columns[1]);
      const type = (columns[2] ?? '').trim().toUpperCase();
      if (!childId || !parentId || !type) continue;
      if (!countryGeonameIds.has(childId) || !countryGeonameIds.has(parentId)) continue;
      const relationType = type.startsWith('ADM') ? 'admin_parent' : 'contains';
      pairs.set(`${childId}:${parentId}:${relationType}`, {
        childId,
        parentId,
        relationType,
      });
    }
    if (pairs.size === 0) return;
    const ids = Array.from(
      new Set(Array.from(pairs.values()).flatMap((pair) => [pair.childId, pair.parentId])),
    );
    const placeIdByGeoname = new Map<number, string>();
    for (let index = 0; index < ids.length; index += 1000) {
      const chunk = ids.slice(index, index + 1000);
      const places = await GeoPlaceModel.find({
        geonameId: { $in: chunk },
      })
        .select({ _id: 1, geonameId: 1 })
        .lean<Array<{ _id: { toString(): string }; geonameId: number }>>();
      for (const place of places) placeIdByGeoname.set(place.geonameId, place._id.toString());
    }
    const operations: AnyBulkWriteOperation[] = [];
    for (const pair of pairs.values()) {
      const fromPlaceId = placeIdByGeoname.get(pair.childId);
      const toPlaceId = placeIdByGeoname.get(pair.parentId);
      if (!fromPlaceId || !toPlaceId || fromPlaceId === toPlaceId) continue;
      operations.push({
        updateOne: {
          filter: { fromPlaceId, toPlaceId, relationType: pair.relationType },
          update: { $setOnInsert: { source: 'hierarchy.txt' } },
          upsert: true,
        },
      });
    }
    if (operations.length > 0) {
      await GeoPlaceRelationModel.bulkWrite(operations, { ordered: false });
    }
  }
}
