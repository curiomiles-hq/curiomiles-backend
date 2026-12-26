import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { TransportModel } from '../../src/infrastructure/database/mongoose/models/transport.model.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';

describe('Transports HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let basePayload: Record<string, unknown>;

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

    basePayload = {
      name: 'Himalayan Tempo Traveller',
      kind: 'Group Vehicle',
      drivenBy: 'Driver',
      capacity: 12,
      description: 'Comfortable group vehicle for hill routes.',
      photoUrl: 'https://example.com/vehicle.jpg',
    };

    app = createApp({ env, logger: createLogger(env), container: buildContainer() });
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

  it('creates a transport and lists it with pagination meta', async () => {
    const created = await createTransport();

    expect(typeof created.id).toBe('string');
    expect(created).toMatchObject(basePayload);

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
    await createTransport({ name: 'Alpha Van' });
    await createTransport({
      name: 'Beta Car',
      kind: 'Car',
      drivenBy: 'Driver',
      capacity: 6,
    });
    await createTransport({
      name: 'Gamma Bike',
      kind: 'Bike',
      drivenBy: 'Self',
      capacity: 2,
    });
    await createTransport({
      name: 'Delta Scooter',
      kind: 'Bike',
      drivenBy: 'Self',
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

    const byKind = await request(app).get('/api/v1/supply/transports').query({ kind: 'Bike' });
    expect(byKind.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
      'Gamma Bike',
    ]);

    const byDrivenBy = await request(app)
      .get('/api/v1/supply/transports')
      .query({ drivenBy: 'Self', kind: 'Bike' });
    expect(byDrivenBy.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Scooter',
      'Gamma Bike',
    ]);

    const combined = await request(app)
      .get('/api/v1/supply/transports')
      .query({ drivenBy: 'Driver', kind: 'Car' });
    expect(combined.body.data.map((item: { name: string }) => item.name)).toEqual(['Beta Car']);
  });

  it('updates a transport and returns TRANSPORT_NOT_FOUND for unknown ids', async () => {
    const created = await createTransport();
    const id = created.id as string;

    const updateResponse = await request(app)
      .patch(`/api/v1/supply/transports/${id}`)
      .send({
        ...basePayload,
        name: 'Updated Tempo Traveller',
        drivenBy: 'Self',
        capacity: 14,
        description: 'Updated description.',
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      name: 'Updated Tempo Traveller',
      drivenBy: 'Self',
      capacity: 14,
      description: 'Updated description.',
    });

    const listResponse = await request(app).get('/api/v1/supply/transports');
    expect(listResponse.body.data[0]).toMatchObject({
      id,
      name: 'Updated Tempo Traveller',
      drivenBy: 'Self',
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

  it('rejects invalid payloads and query filters', async () => {
    const missingName = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, name: '' });
    expect(missingName.status).toBe(400);
    expect(missingName.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const badKind = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, kind: 'Truck' });
    expect(badKind.status).toBe(400);

    const badDrivenBy = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, drivenBy: 'Pilot' });
    expect(badDrivenBy.status).toBe(400);

    const badCapacity = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, capacity: 0 });
    expect(badCapacity.status).toBe(400);

    const badPhoto = await request(app)
      .post('/api/v1/supply/transports')
      .send({ ...basePayload, photoUrl: 'not-a-url' });
    expect(badPhoto.status).toBe(400);

    const badQuery = await request(app).get('/api/v1/supply/transports').query({ kind: 'Truck' });
    expect(badQuery.status).toBe(400);
  });
});
