import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { authedRequest, createTestAccessToken } from '../support/http.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  SupplyOption,
  SupplyOptionCategory,
} from '../../src/domain/entities/supply-option.entity.js';
import { Destination } from '../../src/domain/entities/destination.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { ActivityModel } from '../../src/infrastructure/database/mongoose/models/activity.model.js';
import { MongooseDestinationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { MongooseSupplyOptionRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { seedSupplyOptions, supplyOptionKey } from '../../src/main/supply-option-seed.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Activities HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let options: Map<string, SupplyOption>;
  let basePayload: Record<string, unknown>;
  let destinationOneId = '';
  let destinationTwoId = '';
  let destinationThreeId = '';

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
    await ActivityModel.init();

    options = await seedSupplyOptions(new MongooseSupplyOptionRepository());

    const destinationRepository = new MongooseDestinationRepository();
    const seedDestination = async (name: string) =>
      (
        await destinationRepository.save(
          Destination.create(
            {
              name,
              categoryId: 'category-test',
              countryCode: 'IN',
              latitude: 31.9,
              longitude: 77.1,
            },
            'test-actor',
          ),
        )
      ).id;
    destinationOneId = await seedDestination('Kasauli');
    destinationTwoId = await seedDestination('Mall Road');
    destinationThreeId = await seedDestination('Gilbert Trail');

    basePayload = {
      name: 'Kasauli Heritage Walk',
      destination: 'Himachal',
      categoryId: optionId('activity_category', 'Sightseeing'),
      startLocation: 'Mall Road, Kasauli',
      endLocation: 'Gilbert Trail, Kasauli',
      durationMinutes: 240,
      description: 'Guided ridge walk.',
      photos: ['https://example.com/activity.jpg'],
    };

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await ActivityModel.deleteMany({});
  });

  async function createActivity(overrides: Record<string, unknown> = {}) {
    const response = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, ...overrides });

    expect(response.status).toBe(201);
    return response.body.data as Record<string, unknown>;
  }

  it('creates an activity and lists it with resolved category, pagination meta, and facets', async () => {
    const created = await createActivity();

    expect(created.id).toMatch(/^[a-f\d]{24}$/);
    expect(created).toMatchObject({
      name: 'Kasauli Heritage Walk',
      destination: 'Himachal',
      category: {
        id: optionId('activity_category', 'Sightseeing'),
        name: 'Sightseeing',
      },
      startLocation: 'Mall Road, Kasauli',
      endLocation: 'Gilbert Trail, Kasauli',
      durationMinutes: 240,
      description: 'Guided ridge walk.',
      photos: ['https://example.com/activity.jpg'],
    });

    const listResponse = await request(app).get('/api/v1/supply/activities');

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0]).toEqual(created);
    expect(listResponse.body.meta).toEqual({
      page: 1,
      limit: 9,
      total: 1,
      totalPages: 1,
      facets: { destinations: ['Himachal'] },
    });
  });

  it('filters by query params and paginates results', async () => {
    const adventureId = optionId('activity_category', 'Adventure');
    const wildlifeId = optionId('activity_category', 'Wildlife');
    const foodId = optionId('activity_category', 'Food');

    await createActivity({ name: 'Alpha Walk' });
    await createActivity({
      name: 'Beta Rafting',
      destination: 'Uttarakhand',
      categoryId: adventureId,
      durationMinutes: 480,
    });
    await createActivity({
      name: 'Gamma Safari',
      destination: 'Uttarakhand',
      categoryId: wildlifeId,
      durationMinutes: 480,
      description: '',
      photos: [],
    });
    await createActivity({
      name: 'Delta Cafe Hop',
      destination: 'Himachal',
      categoryId: foodId,
      durationMinutes: 240,
    });

    const pageOne = await request(app)
      .get('/api/v1/supply/activities')
      .query({ page: 1, limit: 2 });
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Alpha Walk',
      'Beta Rafting',
    ]);
    expect(pageOne.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const pageTwo = await request(app)
      .get('/api/v1/supply/activities')
      .query({ page: 2, limit: 2 });
    expect(pageTwo.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Cafe Hop',
      'Gamma Safari',
    ]);

    const bySearch = await request(app).get('/api/v1/supply/activities').query({ q: 'delta' });
    expect(bySearch.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Cafe Hop',
    ]);

    const byDestination = await request(app)
      .get('/api/v1/supply/activities')
      .query({ destination: 'Uttarakhand' });
    expect(byDestination.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Beta Rafting',
      'Gamma Safari',
    ]);
    expect(byDestination.body.meta.facets.destinations).toEqual(['Himachal', 'Uttarakhand']);

    const byCategory = await request(app)
      .get('/api/v1/supply/activities')
      .query({ categoryId: adventureId });
    expect(byCategory.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Beta Rafting',
    ]);

    const byDuration = await request(app)
      .get('/api/v1/supply/activities')
      .query({ durationMinutes: 480, destination: 'Uttarakhand' });
    expect(byDuration.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Beta Rafting',
      'Gamma Safari',
    ]);

    const combined = await request(app)
      .get('/api/v1/supply/activities')
      .query({ categoryId: foodId, durationMinutes: 240 });
    expect(combined.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Delta Cafe Hop',
    ]);
  });

  it('updates an activity and returns ACTIVITY_NOT_FOUND for unknown ids', async () => {
    const created = await createActivity();
    const id = created.id as string;
    const cultureId = optionId('activity_category', 'Culture');

    const updateResponse = await request(app)
      .patch(`/api/v1/supply/activities/${id}`)
      .send({
        ...basePayload,
        name: 'Updated Heritage Walk',
        categoryId: cultureId,
        durationMinutes: 480,
        photos: ['https://example.com/activity.jpg', 'https://example.com/activity-2.jpg'],
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      name: 'Updated Heritage Walk',
      category: { id: cultureId, name: 'Culture' },
      durationMinutes: 480,
      photos: ['https://example.com/activity.jpg', 'https://example.com/activity-2.jpg'],
    });

    const listResponse = await request(app).get('/api/v1/supply/activities');
    expect(listResponse.body.data[0]).toMatchObject({
      id,
      name: 'Updated Heritage Walk',
      category: { id: cultureId, name: 'Culture' },
      durationMinutes: 480,
    });

    const missingResponse = await request(app)
      .patch('/api/v1/supply/activities/does-not-exist')
      .send(basePayload);

    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toMatchObject({
      error: { code: 'ACTIVITY_NOT_FOUND' },
    });
  });

  it('attaches activity destination, start, and end locations to curated destinations', async () => {
    const created = await request(app)
      .post('/api/v1/supply/activities')
      .send({
        ...basePayload,
        destinationId: destinationOneId,
        destination: 'stale destination',
        startLocationId: destinationTwoId,
        startLocation: 'stale start',
        endLocationId: destinationThreeId,
        endLocation: 'stale end',
      });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      destinationId: destinationOneId,
      destination: 'Kasauli',
      startLocationId: destinationTwoId,
      startLocation: 'Mall Road',
      endLocationId: destinationThreeId,
      endLocation: 'Gilbert Trail',
    });

    const id = created.body.data.id as string;
    const updated = await request(app)
      .patch(`/api/v1/supply/activities/${id}`)
      .send({
        ...basePayload,
        destinationId: destinationThreeId,
        destination: 'ignored',
        startLocationId: destinationOneId,
        startLocation: 'ignored',
        endLocationId: destinationTwoId,
        endLocation: 'ignored',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      destinationId: destinationThreeId,
      destination: 'Gilbert Trail',
      startLocationId: destinationOneId,
      startLocation: 'Kasauli',
      endLocationId: destinationTwoId,
      endLocation: 'Mall Road',
    });

    const cases: Array<[string, string]> = [
      ['destinationId', 'ACTIVITY_DESTINATION_INVALID'],
      ['startLocationId', 'ACTIVITY_START_LOCATION_INVALID'],
      ['endLocationId', 'ACTIVITY_END_LOCATION_INVALID'],
    ];
    for (const [field, code] of cases) {
      const response = await request(app)
        .post('/api/v1/supply/activities')
        .send({ ...basePayload, [field]: 'missing-destination' });
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code } });
    }
  });

  it('rejects invalid payloads, unknown option ids, and wrong-category option ids', async () => {
    const missingName = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, name: '' });
    expect(missingName.status).toBe(400);
    expect(missingName.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const unknownCategory = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, categoryId: 'missing-category' });
    expect(unknownCategory.status).toBe(400);
    expect(unknownCategory.body).toMatchObject({
      error: { code: 'ACTIVITY_CATEGORY_INVALID' },
    });

    const wrongCategory = await request(app)
      .post('/api/v1/supply/activities')
      .send({
        ...basePayload,
        categoryId: optionId('transport_kind', 'Car'),
      });
    expect(wrongCategory.status).toBe(400);
    expect(wrongCategory.body).toMatchObject({
      error: { code: 'ACTIVITY_CATEGORY_INVALID' },
    });

    const badDuration = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, durationMinutes: 300 });
    expect(badDuration.status).toBe(400);
    expect(badDuration.body).toMatchObject({
      error: { code: 'ACTIVITY_DURATION_INVALID' },
    });

    const badPhoto = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, photos: ['not-a-url'] });
    expect(badPhoto.status).toBe(400);

    const badDestination = await request(app)
      .post('/api/v1/supply/activities')
      .send({ ...basePayload, destination: '' });
    expect(badDestination.status).toBe(400);
  });
});
