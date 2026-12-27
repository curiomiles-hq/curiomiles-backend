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
import { ActivityModel } from '../../src/infrastructure/database/mongoose/models/activity.model.js';
import { StayModel } from '../../src/infrastructure/database/mongoose/models/stay.model.js';
import { SupplyOptionModel } from '../../src/infrastructure/database/mongoose/models/supply-option.model.js';
import { TransportModel } from '../../src/infrastructure/database/mongoose/models/transport.model.js';
import { MongooseSupplyOptionRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { CryptoIdGenerator } from '../../src/infrastructure/id/crypto-id-generator.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { seedSupplyOptions, supplyOptionKey } from '../../src/main/supply-option-seed.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Supply options HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let options: Map<string, SupplyOption>;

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
    await SupplyOptionModel.init();
    await TransportModel.init();
    await ActivityModel.init();
    await StayModel.init();

    options = await seedSupplyOptions(
      new MongooseSupplyOptionRepository(),
      new CryptoIdGenerator(),
    );

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await TransportModel.deleteMany({});
    await ActivityModel.deleteMany({});
    await StayModel.deleteMany({});
  });

  it('lists all option groups for management and forms', async () => {
    const response = await request(app).get('/api/v1/supply/options');

    expect(response.status).toBe(200);
    expect(response.body.data.stayTypes).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Hotel' })]),
    );
    expect(response.body.data.hotelCategories).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Premium' })]),
    );
    expect(response.body.data.roomOptions).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: '4 Bed Dorm' })]),
    );
    expect(response.body.data.amenities).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Wifi' })]),
    );
    expect(response.body.data.transportKinds).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Group Vehicle' })]),
    );
    expect(response.body.data.transportDrivenBy).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Driver' })]),
    );
    expect(response.body.data.activityCategories).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Sightseeing' })]),
    );
  });

  it('creates, renames, and deletes options with validation', async () => {
    const createResponse = await request(app)
      .post('/api/v1/supply/options')
      .send({ category: 'activity_category', name: '  Pottery Workshop  ' });

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.data).toMatchObject({
      category: 'activity_category',
      name: 'Pottery Workshop',
    });
    const createdId = createResponse.body.data.id as string;
    expect(typeof createdId).toBe('string');

    const duplicateResponse = await request(app)
      .post('/api/v1/supply/options')
      .send({ category: 'activity_category', name: 'pottery workshop' });
    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_NAME_TAKEN' },
    });

    const invalidCategory = await request(app)
      .post('/api/v1/supply/options')
      .send({ category: 'destination', name: 'Manali' });
    expect(invalidCategory.status).toBe(400);
    expect(invalidCategory.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const renameResponse = await request(app)
      .patch(`/api/v1/supply/options/${createdId}`)
      .send({ name: 'Pottery & Clay Workshop' });
    expect(renameResponse.status).toBe(200);
    expect(renameResponse.body.data).toMatchObject({
      id: createdId,
      category: 'activity_category',
      name: 'Pottery & Clay Workshop',
    });

    const renameConflict = await request(app)
      .patch(`/api/v1/supply/options/${createdId}`)
      .send({ name: 'Sightseeing' });
    expect(renameConflict.status).toBe(409);
    expect(renameConflict.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_NAME_TAKEN' },
    });

    const unknownRename = await request(app)
      .patch('/api/v1/supply/options/does-not-exist')
      .send({ name: 'Anything' });
    expect(unknownRename.status).toBe(404);
    expect(unknownRename.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_NOT_FOUND' },
    });

    const deleteResponse = await request(app).delete(`/api/v1/supply/options/${createdId}`);
    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body.data).toEqual({ id: createdId });

    const deleteMissing = await request(app).delete(`/api/v1/supply/options/${createdId}`);
    expect(deleteMissing.status).toBe(404);
    expect(deleteMissing.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_NOT_FOUND' },
    });

    const listResponse = await request(app).get('/api/v1/supply/options');
    expect(
      listResponse.body.data.activityCategories.some(
        (option: { id: string }) => option.id === createdId,
      ),
    ).toBe(false);
  });

  it('renamed options are reflected on transport records and in-use options cannot be deleted', async () => {
    const createdOption = await request(app)
      .post('/api/v1/supply/options')
      .send({ category: 'transport_kind', name: 'Tempo Van' });
    expect(createdOption.status).toBe(201);
    const kindId = createdOption.body.data.id as string;

    const transportResponse = await request(app)
      .post('/api/v1/supply/transports')
      .send({
        name: 'Himalayan Tempo Van',
        kindId,
        drivenById: optionId('transport_driven_by', 'Driver'),
        capacity: 10,
        description: '',
        photoUrl: '',
      });
    expect(transportResponse.status).toBe(201);
    expect(transportResponse.body.data.kind).toEqual({ id: kindId, name: 'Tempo Van' });

    const deleteInUse = await request(app).delete(`/api/v1/supply/options/${kindId}`);
    expect(deleteInUse.status).toBe(409);
    expect(deleteInUse.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_IN_USE' },
    });

    const renameResponse = await request(app)
      .patch(`/api/v1/supply/options/${kindId}`)
      .send({ name: 'Tempo Traveller Van' });
    expect(renameResponse.status).toBe(200);

    const listResponse = await request(app).get('/api/v1/supply/transports');
    expect(listResponse.body.data[0].kind).toEqual({
      id: kindId,
      name: 'Tempo Traveller Van',
    });

    const deleteSeedOption = await request(app).delete(
      `/api/v1/supply/options/${optionId('transport_driven_by', 'Driver')}`,
    );
    expect(deleteSeedOption.status).toBe(409);
    expect(deleteSeedOption.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_IN_USE' },
    });
  });

  it('in-use checks also cover activities and stays', async () => {
    const categoryResponse = await request(app)
      .post('/api/v1/supply/options')
      .send({ category: 'activity_category', name: 'Photography Walk' });
    const categoryId = categoryResponse.body.data.id as string;

    const activityResponse = await request(app).post('/api/v1/supply/activities').send({
      name: 'Sunrise Photo Walk',
      destination: 'Himachal',
      categoryId,
      startLocation: 'Mall Road',
      endLocation: 'Ridge',
      durationMinutes: 240,
      description: '',
      photos: [],
    });
    expect(activityResponse.status).toBe(201);

    const deleteActivityOption = await request(app).delete(`/api/v1/supply/options/${categoryId}`);
    expect(deleteActivityOption.status).toBe(409);
    expect(deleteActivityOption.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_IN_USE' },
    });

    await StayModel.create({
      id: 'stay-test',
      name: 'Test Stay',
      destination: 'Himachal',
      location: '',
      typeId: optionId('stay_type', 'Hotel'),
      hotelCategoryId: optionId('hotel_category', 'Premium'),
      starRating: 4,
      roomOptionIds: [optionId('room_option', 'Double Sharing')],
      mapPinUrl: '',
      amenityIds: [],
      photos: [],
      status: 'Active',
      vendorPocName: 'Test Vendor',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816044210',
    });

    const deleteStayOption = await request(app).delete(
      `/api/v1/supply/options/${optionId('stay_type', 'Hotel')}`,
    );
    expect(deleteStayOption.status).toBe(409);
    expect(deleteStayOption.body).toMatchObject({
      error: { code: 'SUPPLY_OPTION_IN_USE' },
    });
  });
});
