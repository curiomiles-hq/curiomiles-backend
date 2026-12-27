import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Department } from '../../src/domain/entities/department.entity.js';
import { Designation } from '../../src/domain/entities/designation.entity.js';
import { PermissionRule } from '../../src/domain/entities/permission-rule.entity.js';
import { User } from '../../src/domain/entities/user.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { AuditLogModel } from '../../src/infrastructure/database/mongoose/models/audit-log.model.js';
import { CountryModel } from '../../src/infrastructure/database/mongoose/models/country.model.js';
import { DepartmentModel } from '../../src/infrastructure/database/mongoose/models/department.model.js';
import { DesignationModel } from '../../src/infrastructure/database/mongoose/models/designation.model.js';
import { DestinationCategoryModel } from '../../src/infrastructure/database/mongoose/models/destination-category.model.js';
import { DestinationModel } from '../../src/infrastructure/database/mongoose/models/destination.model.js';
import { GeoFeatureClassModel } from '../../src/infrastructure/database/mongoose/models/geo-feature-class.model.js';
import { GeoFeatureCodeModel } from '../../src/infrastructure/database/mongoose/models/geo-feature-code.model.js';
import { GeoPlaceModel } from '../../src/infrastructure/database/mongoose/models/geo-place.model.js';
import { GeoPlaceNameModel } from '../../src/infrastructure/database/mongoose/models/geo-place-name.model.js';
import { GeoPlaceRelationModel } from '../../src/infrastructure/database/mongoose/models/geo-place-relation.model.js';
import { ImportJobModel } from '../../src/infrastructure/database/mongoose/models/import-job.model.js';
import { PermissionRuleModel } from '../../src/infrastructure/database/mongoose/models/permission-rule.model.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { MongooseDepartmentRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongoosePermissionRuleRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseUserRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { authedRequest, createTestAccessToken } from '../support/http.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

const DESTINATION_PERMISSIONS = [
  'destination.read',
  'destination.create',
  'destination.update',
  'destination.archive',
  'destination.verify',
  'destination.publish',
  'destination.category.manage',
  'destination.import.manage',
] as const;

function placeRow(values: {
  geonameId: number;
  name: string;
  asciiName?: string;
  latitude: number;
  longitude: number;
  featureClass: string;
  featureCode: string;
  admin1Code?: string;
  admin2Code?: string;
  population?: number;
  elevation?: number;
  timezone?: string;
}): string {
  const columns = [
    String(values.geonameId),
    values.name,
    values.asciiName ?? values.name,
    '',
    String(values.latitude),
    String(values.longitude),
    values.featureClass,
    values.featureCode,
    'IN',
    '',
    values.admin1Code ?? '',
    values.admin2Code ?? '',
    '',
    '',
    String(values.population ?? 0),
    values.elevation !== undefined ? String(values.elevation) : '',
    '',
    values.timezone ?? 'Asia/Kolkata',
    '2024-01-01',
  ];
  return columns.join('\t');
}

async function createFixtureDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'curiomiles-geo-fixture-'));
  const countryInfo = [
    '# GeoNames country info',
    [
      'IN',
      'IND',
      '356',
      'IN',
      'India',
      'New Delhi',
      '3287590',
      '1463865525',
      'AS',
      '.in',
      'INR',
      'Rupee',
      '91',
      '######',
      '^(\\d{6})$',
      'en-IN,hi',
      '1269750',
      'CN,NP',
      '',
    ].join('\t'),
  ].join('\n');
  const timeZones = [
    'CountryCode\tTimeZoneId\tGMT offset 1. Jan 2026\tDST offset 1. Jul 2026\trawOffset (independant of DST)',
    'IN\tAsia/Kolkata\t5.5\t5.5\t5.5',
  ].join('\n');
  const languages = [
    'ISO 639-3\tISO 639-2\tISO 639-1\tLanguage Name',
    'hin\thin\thi\tHindi',
    'eng\ten\ten\tEnglish',
  ].join('\n');
  const featureCodes = [
    'A.ADM1\tfirst-order administrative division\ta primary administrative division',
    'A.ADM2\tsecond-order administrative division\ta subdivision of a first-order division',
    'A.PCLI\tindependent political entity\tan independent political entity',
    'P.PPL\tpopulated place\tcity, town, or village',
    'H.LK\tlake\ta body of water',
    'T.MT\tmountain\ta mountain peak',
    'T.VAL\tvalley\ta valley',
  ].join('\n');
  const admin1 = [
    'IN.01\tHimachal Pradesh\tHimachal Pradesh\t1001',
    'IN.02\tLadakh\tLadakh\t1002',
  ].join('\n');
  const admin2 = [
    'IN.01.001\tKullu\tKullu\t2001',
    'IN.01.002\tLahaul and Spiti\tLahaul and Spiti\t2002',
    'IN.02.001\tLeh\tLeh\t2003',
  ].join('\n');
  const places = [
    placeRow({
      geonameId: 1269750,
      name: 'India',
      latitude: 22,
      longitude: 79,
      featureClass: 'A',
      featureCode: 'PCLI',
      admin1Code: '00',
      population: 1463865525,
    }),
    placeRow({
      geonameId: 1001,
      name: 'Himachal Pradesh',
      latitude: 31.9,
      longitude: 77.1,
      featureClass: 'A',
      featureCode: 'ADM1',
      admin1Code: '01',
    }),
    placeRow({
      geonameId: 1002,
      name: 'Ladakh',
      latitude: 34.1,
      longitude: 77.5,
      featureClass: 'A',
      featureCode: 'ADM1',
      admin1Code: '02',
    }),
    placeRow({
      geonameId: 2001,
      name: 'Kullu',
      latitude: 31.95,
      longitude: 77.1,
      featureClass: 'A',
      featureCode: 'ADM2',
      admin1Code: '01',
      admin2Code: '001',
    }),
    placeRow({
      geonameId: 2002,
      name: 'Lahaul and Spiti',
      latitude: 32.5,
      longitude: 77.2,
      featureClass: 'A',
      featureCode: 'ADM2',
      admin1Code: '01',
      admin2Code: '002',
    }),
    placeRow({
      geonameId: 2003,
      name: 'Leh',
      latitude: 34.15,
      longitude: 77.57,
      featureClass: 'A',
      featureCode: 'ADM2',
      admin1Code: '02',
      admin2Code: '001',
    }),
    placeRow({
      geonameId: 3001,
      name: 'Manali',
      latitude: 32.2396,
      longitude: 77.1887,
      featureClass: 'P',
      featureCode: 'PPL',
      admin1Code: '01',
      admin2Code: '001',
      population: 30000,
    }),
    placeRow({
      geonameId: 3002,
      name: 'Pangong Tso',
      latitude: 33.7,
      longitude: 78.7,
      featureClass: 'H',
      featureCode: 'LK',
      admin1Code: '02',
      admin2Code: '001',
    }),
    placeRow({
      geonameId: 3003,
      name: 'Friendship Peak',
      latitude: 32.3,
      longitude: 77.2,
      featureClass: 'T',
      featureCode: 'MT',
      admin1Code: '01',
      admin2Code: '001',
      elevation: 5289,
    }),
    placeRow({
      geonameId: 3004,
      name: 'Tirthan Valley',
      latitude: 31.6,
      longitude: 77.4,
      featureClass: 'T',
      featureCode: 'VAL',
      admin1Code: '01',
      admin2Code: '001',
    }),
    placeRow({
      geonameId: 3005,
      name: 'Leh Market',
      latitude: 34.16,
      longitude: 77.58,
      featureClass: 'P',
      featureCode: 'PPL',
      admin1Code: '02',
      admin2Code: '001',
      population: 28000,
    }),
    'malformed\trow',
  ].join('\n');
  const alternateNames = [
    '900001\t3001\thi\tमनाली\t1\t\t\t\t\t',
    '900002\t3001\ten\tManali Valley\t\t\t\t\t\t',
    '900003\t3002\ten\tPangong Lake\t1\t\t\t\t\t',
    '900004\t1002\thi\tलद्दाख\t1\t\t\t\t\t',
    '900005\t999999\ten\tElsewhere\t\t\t\t\t\t',
  ].join('\n');
  const hierarchy = [
    '1269750\t1001\tADM',
    '1269750\t1002\tADM',
    '1001\t2001\tADM',
    '1001\t2002\tADM',
    '1002\t2003\tADM',
    '2001\t3001\tADM',
  ].join('\n');
  await writeFile(join(directory, 'countryInfo.txt'), countryInfo, 'utf8');
  await writeFile(join(directory, 'timeZones.txt'), timeZones, 'utf8');
  await writeFile(join(directory, 'iso-languagecodes.txt'), languages, 'utf8');
  await writeFile(join(directory, 'featureCodes_en.txt'), featureCodes, 'utf8');
  await writeFile(join(directory, 'admin1CodesASCII.txt'), admin1, 'utf8');
  await writeFile(join(directory, 'admin2Codes.txt'), admin2, 'utf8');
  await writeFile(join(directory, 'IN.txt'), places, 'utf8');
  await writeFile(join(directory, 'alternateNamesV2.txt'), alternateNames, 'utf8');
  await writeFile(join(directory, 'hierarchy.txt'), hierarchy, 'utf8');
  execFileSync('zip', ['-q', 'IN.zip', 'IN.txt'], { cwd: directory });
  execFileSync('zip', ['-q', 'alternateNamesV2.zip', 'alternateNamesV2.txt'], { cwd: directory });
  execFileSync('zip', ['-q', 'hierarchy.zip', 'hierarchy.txt'], { cwd: directory });
  return directory;
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForImportJob(app: Express, jobId: string): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const response = await request(app).get(`/api/v1/admin/geo/imports/${jobId}`);
    expect(response.status).toBe(200);
    const job = response.body.data as Record<string, unknown>;
    if (job.status !== 'queued' && job.status !== 'running') {
      return job;
    }
    await wait(50);
  }
  throw new Error(`Import job ${jobId} did not finish in time.`);
}

describe('Destination module', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let fixtureDir = '';
  let env: ReturnType<typeof loadEnv>;
  let readOnlyToken = '';
  let noAccessToken = '';

  beforeAll(async () => {
    fixtureDir = await createFixtureDirectory();
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();
    env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'test-secret-at-least-16-chars',
      JWT_EXPIRES_IN: '1h',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_ALLOWED_DOMAIN: 'curiomiles.com',
      GEONAMES_DATA_DIR: fixtureDir,
    });
    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await Promise.all([
      CountryModel.init(),
      GeoPlaceModel.init(),
      GeoPlaceNameModel.init(),
      GeoPlaceRelationModel.init(),
      GeoFeatureClassModel.init(),
      GeoFeatureCodeModel.init(),
      DestinationCategoryModel.init(),
      DestinationModel.init(),
      ImportJobModel.init(),
      AuditLogModel.init(),
      DepartmentModel.init(),
      DesignationModel.init(),
      PermissionRuleModel.init(),
      UserModel.init(),
    ]);

    const departmentRepository = new MongooseDepartmentRepository();
    const designationRepository = new MongooseDesignationRepository();
    const ruleRepository = new MongoosePermissionRuleRepository();
    const userRepository = new MongooseUserRepository();

    const department = await departmentRepository.save(
      Department.create({ name: 'Geo Operations' }),
    );
    const designation = await designationRepository.save(
      Designation.create({ name: 'Geo Manager' }),
    );
    await ruleRepository.save(
      PermissionRule.create({
        targetType: 'department',
        targetId: department.id,
        permissions: [...DESTINATION_PERMISSIONS],
      }),
    );
    const user = await userRepository.save(
      User.create({
        firstName: 'Geo',
        lastName: 'Admin',
        phoneCountryCode: '+91',
        phoneNumber: '9816044210',
        email: 'geo.admin@curiomiles.com',
        departmentId: department.id,
        designationId: designation.id,
      }),
    );
    accessToken = await createTestAccessToken(env, user.id);

    const readDepartment = await departmentRepository.save(
      Department.create({ name: 'Geo Read Only' }),
    );
    await ruleRepository.save(
      PermissionRule.create({
        targetType: 'department',
        targetId: readDepartment.id,
        permissions: ['destination.read'],
      }),
    );
    const readUser = await userRepository.save(
      User.create({
        firstName: 'Geo',
        lastName: 'Reader',
        phoneCountryCode: '+91',
        phoneNumber: '9816044211',
        email: 'geo.reader@curiomiles.com',
        departmentId: readDepartment.id,
        designationId: designation.id,
      }),
    );
    readOnlyToken = await createTestAccessToken(env, readUser.id);

    const noDepartment = await departmentRepository.save(
      Department.create({ name: 'No Geo Access' }),
    );
    const noUser = await userRepository.save(
      User.create({
        firstName: 'No',
        lastName: 'Access',
        phoneCountryCode: '+91',
        phoneNumber: '9816044212',
        email: 'no.geo@curiomiles.com',
        departmentId: noDepartment.id,
        designationId: designation.id,
      }),
    );
    noAccessToken = await createTestAccessToken(env, noUser.id);

    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
    if (fixtureDir) {
      await rm(fixtureDir, { recursive: true, force: true });
    }
  });

  it('validates, dry-runs, imports, and re-imports India data idempotently', async () => {
    const validation = await request(app)
      .post('/api/v1/admin/geo/imports/validate')
      .send({ countryCode: 'IN' });
    expect(validation.status).toBe(200);
    expect(validation.body.data.valid).toBe(true);
    expect(validation.body.data.files.length).toBeGreaterThanOrEqual(9);

    const dryRunStart = await request(app)
      .post('/api/v1/admin/geo/imports')
      .send({ countryCode: 'IN', dryRun: true });
    expect(dryRunStart.status).toBe(202);
    const dryRunJob = await waitForImportJob(app, dryRunStart.body.data.id as string);
    expect(dryRunJob.status).toBe('completed_with_errors');
    expect(dryRunJob.insertedRecords).toBe(0);
    expect(await GeoPlaceModel.countDocuments({})).toBe(0);
    expect(await CountryModel.countDocuments({})).toBe(0);

    const importStart = await request(app)
      .post('/api/v1/admin/geo/imports')
      .send({ countryCode: 'IN' });
    expect(importStart.status).toBe(202);
    const importJob = await waitForImportJob(app, importStart.body.data.id as string);
    expect(importJob).toMatchObject({
      status: 'completed_with_errors',
      totalRecords: 12,
      processedRecords: 12,
      insertedRecords: 11,
      updatedRecords: 0,
      skippedRecords: 0,
      failedRecords: 1,
    });
    expect((importJob.errorLog as unknown[]).length).toBe(1);
    expect(await GeoPlaceModel.countDocuments({})).toBe(11);
    expect(await GeoPlaceNameModel.countDocuments({})).toBe(4);
    expect(await GeoPlaceRelationModel.countDocuments({})).toBeGreaterThan(0);
    expect(await CountryModel.countDocuments({})).toBe(1);
    expect(await GeoFeatureClassModel.countDocuments({})).toBe(4);
    expect(await GeoFeatureCodeModel.countDocuments({})).toBe(7);

    const country = await CountryModel.findOne({ code: 'IN' }).lean();
    expect(country).toMatchObject({
      name: 'India',
      capital: 'New Delhi',
      timezones: ['Asia/Kolkata'],
      languages: ['en-IN', 'hi'],
    });
    expect(country?.languageNames).toEqual(expect.arrayContaining(['English', 'Hindi']));

    const manaliDoc = await GeoPlaceModel.findOne({ geonameId: 3001 }).lean();
    expect(manaliDoc).toMatchObject({
      name: 'Manali',
      normalizedName: 'manali',
      featureCode: 'PPL',
      admin1Name: 'Himachal Pradesh',
      admin2Name: 'Kullu',
      dataSource: 'geonames',
    });
    expect(manaliDoc?.location).toEqual({ type: 'Point', coordinates: [77.1887, 32.2396] });

    const relationCount = await GeoPlaceRelationModel.countDocuments({});
    const repeatStart = await request(app)
      .post('/api/v1/admin/geo/imports')
      .send({ countryCode: 'IN' });
    expect(repeatStart.status).toBe(202);
    const repeatJob = await waitForImportJob(app, repeatStart.body.data.id as string);
    expect(repeatJob).toMatchObject({
      status: 'completed_with_errors',
      insertedRecords: 0,
      updatedRecords: 11,
      failedRecords: 1,
    });
    expect(await GeoPlaceModel.countDocuments({})).toBe(11);
    expect(await GeoPlaceNameModel.countDocuments({})).toBe(4);
    expect(await GeoPlaceRelationModel.countDocuments({})).toBe(relationCount);
  });

  it('searches, autocompletes, finds nearby places, and returns full geo details', async () => {
    const search = await request(app).get('/api/v1/geo/search').query({ q: 'manali' });
    expect(search.status).toBe(200);
    expect(search.body.data[0]).toMatchObject({
      name: 'Manali',
      featureClass: 'P',
      featureCode: 'PPL',
      featureCodeName: 'populated place',
      countryName: 'India',
      admin1Name: 'Himachal Pradesh',
      admin2Name: 'Kullu',
    });
    expect(search.body.data[0].id).toMatch(/^[a-f\d]{24}$/);

    const altSearch = await request(app).get('/api/v1/geo/search').query({ q: 'manali valley' });
    expect(altSearch.body.data.some((item: { name: string }) => item.name === 'Manali')).toBe(true);

    const hindiSearch = await request(app).get('/api/v1/geo/search').query({ q: 'मनाली' });
    expect(hindiSearch.body.data.some((item: { name: string }) => item.name === 'Manali')).toBe(
      true,
    );

    const fuzzySearch = await request(app).get('/api/v1/geo/search').query({ q: 'manli' });
    expect(fuzzySearch.status).toBe(200);
    expect(fuzzySearch.body.meta.fuzzy).toBe(true);
    expect(fuzzySearch.body.data.some((item: { name: string }) => item.name === 'Manali')).toBe(
      true,
    );

    const suggestions = await request(app)
      .get('/api/v1/geo/search/suggestions')
      .query({ q: 'pangong' });
    expect(suggestions.status).toBe(200);
    expect(suggestions.body.data[0]).toMatchObject({ name: 'Pangong Tso' });

    const filtered = await request(app)
      .get('/api/v1/geo/search')
      .query({ featureClass: 'T', countryCode: 'IN' });
    expect(filtered.body.data.map((item: { name: string }) => item.name)).toEqual(
      expect.arrayContaining(['Friendship Peak', 'Tirthan Valley']),
    );
    expect(
      filtered.body.data.every((item: { featureClass: string }) => item.featureClass === 'T'),
    ).toBe(true);

    const byFeatureCode = await request(app).get('/api/v1/geo/search').query({ featureCode: 'MT' });
    expect(byFeatureCode.body.data).toHaveLength(1);
    expect(byFeatureCode.body.data[0].name).toBe('Friendship Peak');

    const placesList = await request(app).get('/api/v1/geo/places').query({ page: 1, limit: 5 });
    expect(placesList.status).toBe(200);
    expect(placesList.body.data).toHaveLength(5);
    expect(placesList.body.meta.total).toBe(11);
    expect(placesList.body.meta.totalPages).toBe(3);

    const nearby = await request(app).get('/api/v1/geo/search/nearby').query({
      latitude: 32.24,
      longitude: 77.19,
      radiusKm: 25,
      limit: 10,
    });
    expect(nearby.status).toBe(200);
    expect(nearby.body.data.some((item: { name: string }) => item.name === 'Manali')).toBe(true);
    expect(
      nearby.body.data.find((item: { name: string }) => item.name === 'Manali').distanceKm,
    ).toBeLessThan(5);

    const manaliId = search.body.data[0].id as string;
    const detail = await request(app).get(`/api/v1/geo/places/${manaliId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: manaliId,
      geonameId: 3001,
      name: 'Manali',
      featureDescription: 'city, town, or village',
      admin1Name: 'Himachal Pradesh',
      admin2Name: 'Kullu',
      population: 30000,
      dataSource: 'geonames',
    });
    expect(detail.body.data.ancestors.map((item: { name: string }) => item.name)).toEqual([
      'India',
      'Himachal Pradesh',
      'Kullu',
    ]);
    expect(detail.body.data.names).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'मनाली', languageCode: 'hi', isPreferred: true }),
        expect.objectContaining({ name: 'Manali Valley', languageCode: 'en' }),
      ]),
    );
    expect(detail.body.data.relations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          direction: 'parent',
          place: expect.objectContaining({ name: 'Kullu' }),
        }),
      ]),
    );

    const names = await request(app).get(`/api/v1/geo/places/${manaliId}/names`);
    expect(names.status).toBe(200);
    expect(names.body.meta.total).toBe(2);
    const ancestors = await request(app).get(`/api/v1/geo/places/${manaliId}/ancestors`);
    expect(ancestors.body.data[0]).toMatchObject({ type: 'country', name: 'India' });
    const relations = await request(app).get(`/api/v1/geo/places/${manaliId}/relations`);
    expect(relations.body.data.length).toBeGreaterThan(0);

    const kulluSearch = await request(app).get('/api/v1/geo/search').query({ q: 'Kullu' });
    const kulluId = kulluSearch.body.data[0].id as string;
    const children = await request(app).get(`/api/v1/geo/places/${kulluId}/children`);
    expect(children.status).toBe(200);
    expect(children.body.data.map((item: { name: string }) => item.name)).toContain('Manali');

    const countries = await request(app).get('/api/v1/geo/countries');
    expect(countries.status).toBe(200);
    expect(countries.body.data).toHaveLength(1);
    expect(countries.body.data[0]).toMatchObject({ code: 'IN', name: 'India' });
    const countryId = countries.body.data[0].id as string;
    const countryDetail = await request(app).get(`/api/v1/geo/countries/${countryId}`);
    expect(countryDetail.body.data).toMatchObject({ code: 'IN', timezones: ['Asia/Kolkata'] });

    const adminAreas = await request(app)
      .get(`/api/v1/geo/countries/${countryId}/administrative-areas`)
      .query({ level: 1 });
    expect(adminAreas.body.data.map((item: { name: string }) => item.name)).toEqual(
      expect.arrayContaining(['Himachal Pradesh', 'Ladakh']),
    );
    const admin2Areas = await request(app)
      .get(`/api/v1/geo/countries/${countryId}/administrative-areas`)
      .query({ level: 2, parentAdmin1Code: '01' });
    expect(admin2Areas.body.data.map((item: { name: string }) => item.name)).toEqual(
      expect.arrayContaining(['Kullu', 'Lahaul and Spiti']),
    );
    const adminChildren = await request(app).get(
      `/api/v1/geo/administrative-areas/${kulluId}/children`,
    );
    expect(adminChildren.body.data.map((item: { name: string }) => item.name)).toContain('Manali');

    const featureClasses = await request(app).get('/api/v1/geo/feature-classes');
    expect(featureClasses.body.data.map((item: { code: string }) => item.code)).toEqual(
      expect.arrayContaining(['A', 'H', 'P', 'T']),
    );
    const featureCodes = await request(app)
      .get('/api/v1/geo/feature-codes')
      .query({ featureClass: 'A' });
    expect(featureCodes.body.data.some((item: { code: string }) => item.code === 'ADM1')).toBe(
      true,
    );

    const missing = await request(app).get('/api/v1/geo/places/not-an-object-id');
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'GEO_PLACE_NOT_FOUND' } });
  });

  it('manages categories, destination workflow, duplicate detection, and overview stats', async () => {
    const mountainCategory = await request(app)
      .post('/api/v1/destination-categories')
      .send({ name: 'Mountain', description: 'Mountain destinations', sortOrder: 1 });
    expect(mountainCategory.status).toBe(201);
    const mountainId = mountainCategory.body.data.id as string;
    expect(mountainId).toMatch(/^[a-f\d]{24}$/);

    const subcategory = await request(app)
      .post('/api/v1/destination-categories')
      .send({ name: 'Trekking Peak', parentId: mountainId });
    expect(subcategory.status).toBe(201);
    const subcategoryId = subcategory.body.data.id as string;
    expect(subcategory.body.data.parentName).toBe('Mountain');

    const duplicateCategory = await request(app)
      .post('/api/v1/destination-categories')
      .send({ name: 'mountain' });
    expect(duplicateCategory.status).toBe(409);
    expect(duplicateCategory.body).toMatchObject({
      error: { code: 'DESTINATION_CATEGORY_NAME_TAKEN' },
    });

    const categories = await request(app).get('/api/v1/destination-categories');
    expect(categories.status).toBe(200);
    expect(categories.body.data).toHaveLength(2);

    const manaliSearch = await request(app).get('/api/v1/geo/search').query({ q: 'manali' });
    const manaliPlace = manaliSearch.body.data[0] as {
      id: string;
      latitude: number;
      longitude: number;
    };

    const createPayload = {
      name: 'Manali Mountain Escape',
      shortDescription: 'Weekend escape into the Kullu mountains.',
      fullDescription: 'A curated base for exploring Manali and the surrounding peaks.',
      categoryId: mountainId,
      subcategoryId,
      tags: ['mountain', 'weekend'],
      countryCode: 'IN',
      admin1Code: '01',
      admin1Name: 'Himachal Pradesh',
      admin2Code: '001',
      admin2Name: 'Kullu',
      cityName: 'Manali',
      latitude: manaliPlace.latitude,
      longitude: manaliPlace.longitude,
      address: 'Old Manali',
      geoPlaceId: manaliPlace.id,
      sourceType: 'geonames',
      images: [{ url: 'https://example.com/manali.jpg', alt: 'Manali mountains' }],
      highlights: ['Old Manali cafes', 'Snow viewpoints'],
      bestTimeToVisit: 'March to June',
      notes: 'Internal notes',
      status: 'draft',
    };

    const created = await request(app).post('/api/v1/destinations').send(createPayload);
    expect(created.status).toBe(201);
    const destinationId = created.body.data.id as string;
    expect(created.body.data).toMatchObject({
      name: 'Manali Mountain Escape',
      category: { id: mountainId, name: 'Mountain' },
      subcategory: { id: subcategoryId, name: 'Trekking Peak' },
      countryName: 'India',
      geoPlaceId: manaliPlace.id,
      geoPlace: { id: manaliPlace.id, name: 'Manali' },
      sourceType: 'geonames',
      status: 'draft',
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      creator: { email: 'geo.admin@curiomiles.com' },
    });

    const duplicateDestination = await request(app)
      .post('/api/v1/destinations')
      .send({ ...createPayload, name: 'manali mountain escape' });
    expect(duplicateDestination.status).toBe(409);
    expect(duplicateDestination.body).toMatchObject({ error: { code: 'DESTINATION_DUPLICATE' } });

    const unverifiedPublish = await request(app).post(
      `/api/v1/destinations/${destinationId}/publish`,
    );
    expect(unverifiedPublish.status).toBe(400);
    expect(unverifiedPublish.body).toMatchObject({ error: { code: 'DESTINATION_NOT_VERIFIED' } });

    const updated = await request(app)
      .patch(`/api/v1/destinations/${destinationId}`)
      .send({ ...createPayload, shortDescription: 'Updated short description.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: destinationId,
      shortDescription: 'Updated short description.',
      status: 'draft',
    });

    const internalDestination = await request(app).post('/api/v1/destinations').send({
      name: 'Tirthan Riverside Camp',
      categoryId: mountainId,
      countryCode: 'IN',
      admin1Code: '01',
      admin1Name: 'Himachal Pradesh',
      admin2Code: '001',
      admin2Name: 'Kullu',
      cityName: 'Tirthan',
      latitude: 31.6,
      longitude: 77.4,
      status: 'pending_review',
    });
    expect(internalDestination.status).toBe(201);
    expect(internalDestination.body.data).toMatchObject({
      sourceType: 'internal',
      status: 'pending_review',
      verificationStatus: 'pending',
      publicationStatus: 'draft',
      geoPlace: {
        dataSource: 'internal',
        geonameId: null,
        name: 'Tirthan Riverside Camp',
      },
    });
    const internalPlaceId = internalDestination.body.data.geoPlaceId as string;
    expect(internalPlaceId).toMatch(/^[a-f\d]{24}$/);
    const internalPlaceDetail = await request(app).get(`/api/v1/geo/places/${internalPlaceId}`);
    expect(internalPlaceDetail.status).toBe(200);
    expect(
      internalPlaceDetail.body.data.ancestors.map((item: { name: string }) => item.name),
    ).toEqual(['India', 'Himachal Pradesh', 'Kullu']);

    const workflowCreate = await request(app)
      .post('/api/v1/destinations')
      .send({
        name: 'Pangong Lake Retreat',
        categoryId: mountainId,
        countryCode: 'IN',
        latitude: 33.7,
        longitude: 78.7,
        geoPlaceId: (await request(app).get('/api/v1/geo/search').query({ q: 'Pangong Tso' })).body
          .data[0].id,
        status: 'draft',
      });
    expect(workflowCreate.status).toBe(201);
    const workflowId = workflowCreate.body.data.id as string;

    const submitted = await request(app).post(`/api/v1/destinations/${workflowId}/submit-review`);
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.status).toBe('pending_review');
    expect(submitted.body.data.verificationStatus).toBe('pending');

    const verified = await request(app).post(`/api/v1/destinations/${workflowId}/verify`);
    expect(verified.status).toBe(200);
    expect(verified.body.data.status).toBe('verified');
    expect(verified.body.data.verificationStatus).toBe('verified');

    const published = await request(app).post(`/api/v1/destinations/${workflowId}/publish`);
    expect(published.status).toBe(200);
    expect(published.body.data).toMatchObject({
      status: 'published',
      publicationStatus: 'published',
    });

    const archived = await request(app).post(`/api/v1/destinations/${workflowId}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body.data).toMatchObject({
      status: 'archived',
      publicationStatus: 'archived',
    });

    const categoryFilteredGeo = await request(app)
      .get('/api/v1/geo/search')
      .query({ q: 'manali', categoryId: mountainId });
    expect(categoryFilteredGeo.status).toBe(200);
    expect(
      categoryFilteredGeo.body.data.some((item: { name: string }) => item.name === 'Manali'),
    ).toBe(true);

    const destinationList = await request(app)
      .get('/api/v1/destinations')
      .query({ q: 'manali', categoryId: mountainId });
    expect(destinationList.status).toBe(200);
    expect(destinationList.body.meta.total).toBe(1);
    expect(destinationList.body.data[0].name).toBe('Manali Mountain Escape');

    const destinationSearch = await request(app)
      .get('/api/v1/destinations/search')
      .query({ verificationStatus: 'pending' });
    expect(destinationSearch.status).toBe(200);
    expect(
      destinationSearch.body.data.some(
        (item: { status: string }) => item.status === 'pending_review',
      ),
    ).toBe(true);

    const destinationDetail = await request(app).get(`/api/v1/destinations/${destinationId}`);
    expect(destinationDetail.status).toBe(200);
    expect(destinationDetail.body.data.name).toBe('Manali Mountain Escape');

    const deactivated = await request(app)
      .patch(`/api/v1/destination-categories/${subcategoryId}`)
      .send({ isActive: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.isActive).toBe(false);

    const overview = await request(app).get('/api/v1/destinations/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.data.stats).toMatchObject({
      totalPlaces: 12,
      totalCountries: 1,
      totalStates: 2,
      totalCitiesAndVillages: 3,
      totalNaturalFeatures: 3,
      totalCuratedDestinations: 3,
      pendingDestinationReviews: 1,
      totalImportedRecords: 11,
      failedImportJobs: 0,
      totalAlternateNames: 4,
      totalInternalPlaces: 1,
    });
    expect(overview.body.data.recentActivity.length).toBeGreaterThan(0);
    expect(overview.body.data.recentImports.length).toBeGreaterThan(0);
    expect(await AuditLogModel.countDocuments({})).toBeGreaterThan(0);
    expect(await DestinationModel.countDocuments({})).toBe(3);
  });

  it('preserves internal places and curated destinations during re-import', async () => {
    const internalBefore = await GeoPlaceModel.findOne({ dataSource: 'internal' }).lean();
    expect(internalBefore).not.toBeNull();
    const destinationsBefore = await DestinationModel.countDocuments({});
    expect(destinationsBefore).toBe(3);

    const start = await request(app).post('/api/v1/admin/geo/imports').send({ countryCode: 'IN' });
    expect(start.status).toBe(202);
    const job = await waitForImportJob(app, start.body.data.id as string);
    expect(job.insertedRecords).toBe(0);
    expect(job.updatedRecords).toBe(11);

    const internalAfter = await GeoPlaceModel.findOne({ dataSource: 'internal' }).lean();
    expect(internalAfter?._id.toString()).toBe(internalBefore?._id.toString());
    expect(await DestinationModel.countDocuments({})).toBe(destinationsBefore);
  });

  it('enforces destination permissions on the backend', async () => {
    const readList = await request(app)
      .get('/api/v1/destinations')
      .set('Authorization', `Bearer ${readOnlyToken}`);
    expect(readList.status).toBe(200);

    const readCreate = await request(app)
      .post('/api/v1/destination-categories')
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .send({ name: 'Should fail' });
    expect(readCreate.status).toBe(403);
    expect(readCreate.body).toMatchObject({ error: { code: 'PERMISSION_DENIED' } });

    const noAccess = await request(app)
      .get('/api/v1/geo/feature-classes')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccess.status).toBe(403);
    expect(noAccess.body).toMatchObject({ error: { code: 'PERMISSION_DENIED' } });

    const noAccessImport = await request(app)
      .get('/api/v1/admin/geo/imports')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccessImport.status).toBe(403);

    const existingModule = await request(app)
      .get('/api/v1/supply/options')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(existingModule.status).toBe(200);
  });

  it('handles import validation failures and retry rules', async () => {
    const invalidValidation = await request(app)
      .post('/api/v1/admin/geo/imports/validate')
      .send({ countryCode: 'ZZ' });
    expect(invalidValidation.status).toBe(200);
    expect(invalidValidation.body.data.valid).toBe(false);
    expect(invalidValidation.body.data.issues.length).toBeGreaterThan(0);

    const failedStart = await request(app)
      .post('/api/v1/admin/geo/imports')
      .send({ countryCode: 'ZZ' });
    expect(failedStart.status).toBe(202);
    const failedJob = await waitForImportJob(app, failedStart.body.data.id as string);
    expect(failedJob.status).toBe('failed');
    expect((failedJob.errorLog as unknown[]).length).toBeGreaterThan(0);

    const retried = await request(app).post(
      `/api/v1/admin/geo/imports/${failedStart.body.data.id as string}/retry`,
    );
    expect(retried.status).toBe(202);
    expect(retried.body.data.retryOf).toBe(failedStart.body.data.id);
    const retriedJob = await waitForImportJob(app, retried.body.data.id as string);
    expect(retriedJob.status).toBe('failed');

    const jobs = await request(app).get('/api/v1/admin/geo/imports').query({ status: 'failed' });
    expect(jobs.status).toBe(200);
    expect(jobs.body.meta.total).toBeGreaterThanOrEqual(2);

    const completedJob = await ImportJobModel.create({
      source: 'geonames',
      countryCode: 'IN',
      dryRun: false,
      status: 'completed',
      stage: 'completed',
      startTime: new Date().toISOString(),
      completionTime: new Date().toISOString(),
    });
    const notRetryable = await request(app).post(
      `/api/v1/admin/geo/imports/${completedJob.id as string}/retry`,
    );
    expect(notRetryable.status).toBe(400);
    expect(notRetryable.body).toMatchObject({ error: { code: 'IMPORT_JOB_NOT_RETRYABLE' } });

    const missingJob = await request(app).get('/api/v1/admin/geo/imports/not-an-id');
    expect(missingJob.status).toBe(404);
    expect(missingJob.body).toMatchObject({ error: { code: 'IMPORT_JOB_NOT_FOUND' } });
  });
});
