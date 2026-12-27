import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { authedRequest, createTestAccessToken } from '../support/http.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  SupplyOption,
  SupplyOptionCategory,
} from '../../src/domain/entities/supply-option.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { TransportModel } from '../../src/infrastructure/database/mongoose/models/transport.model.js';
import { MongooseSupplyOptionRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../../src/infrastructure/id/crypto-id-generator.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { seedSupplyOptions, supplyOptionKey } from '../../src/main/supply-option-seed.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Transports HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let options: Map<string, SupplyOption>;
  let basePayload: Record<string, unknown>;

  function optionId(category: SupplyOptionCategory, name: string): string {
    return options.get(supplyOptionKey(category, name))!.id;
  }

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();

    const env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await TransportModel.init();

    options = await seedSupplyOptions(
      new MongooseSupplyOptionRepository(),
      new CryptoIdGenerator(),
    );

    basePayload = {
      name: 'Himalayan Tempo Traveller',
      kindId: optionId('transport_kind', 'Group Vehicle'),
      drivenById: optionId('transport_driven_by', 'Driver'),
      capacity: 12,
      description: 'Comfortable group vehicle for hill routes.',
      photoUrl: 'https://example.com/vehicle.jpg',
    };

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await TransportModel.deleteMany({});
  });

  async function createTransport(overrides: Record<string, unknown> = {}) {
    const response = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, ...overrides });

    expect(response.status).toBe(201);
    return response.body.data as Record<string, unknown>;
  }

  it('creates a transport and lists it with resolved option references and pagination meta', async () => {
    const created = await createTransport();

    expect(typeof created.id).toBe('string');
    expect(created).toMatchObject({
      name: 'Himalayan Tempo Traveller',
      kind: { id: optionId('transport_kind', 'Group Vehicle'), name: 'Group Vehicle' },
      drivenBy: { id: optionId('transport_driven_by', 'Driver'), name: 'Driver' },
      capacity: 12,
      description: 'Comfortable group vehicle for hill routes.',
      photoUrl: 'https://example.com/vehicle.jpg',
    });

    const listResponse = await request(app).get('/api/v1/supply/transports');

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0]).toEqual(created);
    expect(listResponse.body.meta).toEqual({
      page: 1,
      limit: 9,
      total: 1,
      totalPages: 1,
    });
  });

  it('filters by query params and paginates results', async () => {
    const carKindId = optionId('transport_kind', 'Car');
    const bikeKindId = optionId('transport_kind', 'Bike');
    const selfDrivenById = optionId('transport_driven_by', 'Self');

    await createTransport({ name: 'Alpha Van' });
    await createTransport({
      name: 'Beta Car',
      kindId: carKindId,
      drivenById: optionId('transport_driven_by', 'Driver'),
      capacity: 6,
    });
    await createTransport({
      name: 'Gamma Bike',
      kindId: bikeKindId,
      drivenById: selfDrivenById,
      capacity: 2,
    });
    await createTransport({
      name: 'Delta Scooter',
      kindId: bikeKindId,
      drivenById: selfDrivenById,
      capacity: 2,
      description: '',
      photoUrl: '',
    });

    const pageOne = await request(app)
      .get('/api/v1/supply/transports')
      .query({ page: 1, limit: 2 });
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Alpha Van',
      'Beta Car',
    ]);
    expect(pageOne.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const pageTwo = await request(app)
      .get('/api/v1/supply/transports')
      .query({ page: 2, limit: 2 });
    expect(pageTwo.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
      'Gamma Bike',
    ]);

    const bySearch = await request(app).get('/api/v1/supply/transports').query({ q: 'delta' });
    expect(bySearch.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
    ]);

    const byKind = await request(app)
      .get('/api/v1/supply/transports')
      .query({ kindId: bikeKindId });
    expect(byKind.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
      'Gamma Bike',
    ]);

    const byDrivenBy = await request(app)
      .get('/api/v1/supply/transports')
      .query({ drivenById: selfDrivenById, kindId: bikeKindId });
    expect(byDrivenBy.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
      'Gamma Bike',
    ]);

    const combined = await request(app)
      .get('/api/v1/supply/transports')
      .query({
        drivenById: optionId('transport_driven_by', 'Driver'),
        kindId: carKindId,
      });
    expect(combined.body.data.map((item: { name: string }) => item.name)).toEqual(['Beta Car']);
  });

  it('updates a transport and returns TRANSPORT_NOT_FOUND for unknown ids', async () => {
    const created = await createTransport();
    const id = created.id as string;
    const selfDrivenById = optionId('transport_driven_by', 'Self');

    const updateResponse = await request(app)
      .patch(`/api/v1/supply/transports/${id}`)
      .send({
        ...basePayload,
        name: 'Updated Tempo Traveller',
        drivenById: selfDrivenById,
        capacity: 14,
        description: 'Updated description.',
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      name: 'Updated Tempo Traveller',
      drivenBy: { id: selfDrivenById, name: 'Self' },
      capacity: 14,
      description: 'Updated description.',
    });

    const listResponse = await request(app).get('/api/v1/supply/transports');
    expect(listResponse.body.data[0]).toMatchObject({
      id,
      name: 'Updated Tempo Traveller',
      drivenBy: { id: selfDrivenById, name: 'Self' },
      capacity: 14,
    });

    const missingResponse = await request(app)
      .patch('/api/v1/supply/transports/does-not-exist')
      .send(basePayload);

    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toMatchObject({
      error: { code: 'TRANSPORT_NOT_FOUND' },
    });
  });

  it('rejects invalid payloads, unknown option ids, and wrong-category option ids', async () => {
    const missingName = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, name: '' });
    expect(missingName.status).toBe(400);
    expect(missingName.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const unknownKind = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, kindId: 'missing-kind' });
    expect(unknownKind.status).toBe(400);
    expect(unknownKind.body).toMatchObject({
      error: { code: 'TRANSPORT_KIND_INVALID' },
    });

    const wrongCategoryKind = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, kindId: optionId('activity_category', 'Sightseeing') });
    expect(wrongCategoryKind.status).toBe(400);
    expect(wrongCategoryKind.body).toMatchObject({
      error: { code: 'TRANSPORT_KIND_INVALID' },
    });

    const unknownDrivenBy = await request(app)
      .post('/api/v1/supply/transports')
      .send({
        ...basePayload,
        drivenById: optionId('transport_kind', 'Car'),
      });
    expect(unknownDrivenBy.status).toBe(400);
    expect(unknownDrivenBy.body).toMatchObject({
      error: { code: 'TRANSPORT_DRIVEN_BY_INVALID' },
    });

    const badCapacity = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, capacity: 0 });
    expect(badCapacity.status).toBe(400);

    const badPhoto = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, photoUrl: 'not-a-url' });
    expect(badPhoto.status).toBe(400);
  });
});
