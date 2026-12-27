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
import { MongooseDestinationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { SupplyOptionModel } from '../../src/infrastructure/database/mongoose/models/supply-option.model.js';
import { StayModel } from '../../src/infrastructure/database/mongoose/models/stay.model.js';
import { MongooseSupplyOptionRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { seedSupplyOptions, supplyOptionKey } from '../../src/main/supply-option-seed.js';

let accessToken = '';
const request = authedRequest(() => accessToken);

describe('Stays HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let options: Map<string, SupplyOption>;
  let basePayload: Record<string, unknown>;
  let himachalDestinationId = '';
  let kulluDestinationId = '';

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
    await StayModel.init();
    await SupplyOptionModel.init();

    options = await seedSupplyOptions(new MongooseSupplyOptionRepository());

    const destinationRepository = new MongooseDestinationRepository();
    const himachalDestination = await destinationRepository.save(
      Destination.create(
        {
          name: 'Himachal Hills',
          categoryId: 'category-test',
          countryCode: 'IN',
          latitude: 31.9,
          longitude: 77.1,
        },
        'test-actor',
      ),
    );
    const kulluDestination = await destinationRepository.save(
      Destination.create(
        {
          name: 'Kullu Valley',
          categoryId: 'category-test',
          countryCode: 'IN',
          latitude: 31.95,
          longitude: 77.1,
        },
        'test-actor',
      ),
    );
    himachalDestinationId = himachalDestination.id;
    kulluDestinationId = kulluDestination.id;

    basePayload = {
      name: 'The Kasauli Pines',
      destination: 'Himachal',
      location: 'Kasauli',
      typeId: optionId('stay_type', 'Hotel'),
      hotelCategoryId: optionId('hotel_category', 'Premium'),
      starRating: 4,
      roomOptionIds: [
        optionId('room_option', 'Single Sharing'),
        optionId('room_option', 'Double Sharing'),
      ],
      mapPinUrl: 'https://maps.google.com/?q=Kasauli',
      amenityIds: [optionId('amenity', 'Wifi'), optionId('amenity', 'Breakfast')],
      photos: [{ url: 'https://example.com/photo.jpg', tag: 'Exterior', alt: 'Exterior view' }],
      status: 'Active',
      vendorPocName: 'Rohit Thakur',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816044210',
    };

    accessToken = await createTestAccessToken(env);
    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await StayModel.deleteMany({});
  });

  async function createStay(overrides: Record<string, unknown> = {}) {
    const response = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, ...overrides });

    expect(response.status).toBe(201);
    return response.body.data as Record<string, unknown>;
  }

  it('lists and creates options, including new custom amenities', async () => {
    const optionsResponse = await request(app).get('/api/v1/supply/stays/options');

    expect(optionsResponse.status).toBe(200);
    expect(optionsResponse.body.data.types).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Hotel' })]),
    );
    expect(optionsResponse.body.data.hotelCategories).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Premium' })]),
    );
    expect(optionsResponse.body.data.roomOptions).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: '4 Bed Dorm' })]),
    );
    expect(optionsResponse.body.data.amenities).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: 'Wifi' })]),
    );

    const createdAmenity = await request(app)
      .post('/api/v1/supply/stays/amenities')
      .send({ name: 'Rooftop Cafe' });
    expect(createdAmenity.status).toBe(201);
    expect(createdAmenity.body.data).toMatchObject({ name: 'Rooftop Cafe' });
    expect(typeof createdAmenity.body.data.id).toBe('string');

    const existingAmenity = await request(app)
      .post('/api/v1/supply/stays/amenities')
      .send({ name: ' rooftop cafe ' });
    expect(existingAmenity.status).toBe(201);
    expect(existingAmenity.body.data.id).toBe(createdAmenity.body.data.id);

    const storedAmenity = await SupplyOptionModel.findById(createdAmenity.body.data.id).lean();
    expect(storedAmenity).toMatchObject({
      category: 'amenity',
      name: 'Rooftop Cafe',
    });
    expect(storedAmenity?._id.toString()).toBe(createdAmenity.body.data.id);
    expect(storedAmenity).not.toHaveProperty('id');

    const stay = await createStay({
      amenityIds: [optionId('amenity', 'Wifi'), createdAmenity.body.data.id as string],
    });
    expect(stay.amenities).toEqual([
      { id: optionId('amenity', 'Wifi'), name: 'Wifi' },
      { id: createdAmenity.body.data.id, name: 'Rooftop Cafe' },
    ]);
  });

  it('creates a stay and lists it with resolved option references, pagination meta, and facets', async () => {
    const created = await createStay();

    expect(created).toMatchObject({
      name: 'The Kasauli Pines',
      destination: 'Himachal',
      location: 'Kasauli',
      type: { id: optionId('stay_type', 'Hotel'), name: 'Hotel' },
      hotelCategory: { id: optionId('hotel_category', 'Premium'), name: 'Premium' },
      starRating: 4,
      roomOptions: [
        { id: optionId('room_option', 'Single Sharing'), name: 'Single Sharing' },
        { id: optionId('room_option', 'Double Sharing'), name: 'Double Sharing' },
      ],
      amenities: [
        { id: optionId('amenity', 'Wifi'), name: 'Wifi' },
        { id: optionId('amenity', 'Breakfast'), name: 'Breakfast' },
      ],
      status: 'Active',
      vendorPocName: 'Rohit Thakur',
      vendorPocCountryCode: '+91',
      vendorPocNumber: '9816044210',
    });
    expect(created.id).toMatch(/^[a-f\d]{24}$/);
    expect(created.photos).toEqual([
      { url: 'https://example.com/photo.jpg', tag: 'Exterior', alt: 'Exterior view' },
    ]);

    const listResponse = await request(app).get('/api/v1/supply/stays');

    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0].id).toBe(created.id);
    expect(listResponse.body.meta).toEqual({
      page: 1,
      limit: 9,
      total: 1,
      totalPages: 1,
      facets: {
        destinations: ['Himachal'],
        locations: ['Kasauli'],
      },
    });
  });

  it('filters by query params and paginates results', async () => {
    const resortTypeId = optionId('stay_type', 'Resort');
    const campTypeId = optionId('stay_type', 'Camp');
    const homestayTypeId = optionId('stay_type', 'Homestay');
    const standardCategoryId = optionId('hotel_category', 'Standard');
    const tripleSharingId = optionId('room_option', 'Triple Sharing');
    const parkingId = optionId('amenity', 'Parking');
    const bonfireId = optionId('amenity', 'Bonfire');

    await createStay({ name: 'Alpha Stay', destination: 'Himachal', location: 'Kasauli' });
    await createStay({
      name: 'Beta Stay',
      destination: 'Ladakh',
      location: 'Leh',
      typeId: resortTypeId,
      hotelCategoryId: standardCategoryId,
      starRating: 5,
    });
    await createStay({
      name: 'Gamma Stay',
      destination: 'Ladakh',
      location: 'Hunder, Nubra Valley',
      typeId: campTypeId,
      roomOptionIds: [tripleSharingId],
      amenityIds: [parkingId, bonfireId],
      status: 'Inactive',
    });
    await createStay({
      name: 'Delta Stay',
      destination: 'Spiti',
      location: 'Kaza',
      typeId: homestayTypeId,
    });

    const pageOne = await request(app).get('/api/v1/supply/stays').query({ page: 1, limit: 2 });
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data.map((stay: { name: string }) => stay.name)).toEqual([
      'Alpha Stay',
      'Beta Stay',
    ]);
    expect(pageOne.body.meta).toMatchObject({ page: 1, limit: 2, total: 4, totalPages: 2 });

    const pageTwo = await request(app).get('/api/v1/supply/stays').query({ page: 2, limit: 2 });
    expect(pageTwo.body.data.map((stay: { name: string }) => stay.name)).toEqual([
      'Delta Stay',
      'Gamma Stay',
    ]);

    const byDestination = await request(app)
      .get('/api/v1/supply/stays')
      .query({ destination: 'Ladakh', typeId: resortTypeId });
    expect(byDestination.body.data.map((stay: { name: string }) => stay.name)).toEqual([
      'Beta Stay',
    ]);

    const byCategory = await request(app)
      .get('/api/v1/supply/stays')
      .query({ hotelCategoryId: standardCategoryId });
    expect(byCategory.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Beta Stay']);

    const bySearch = await request(app).get('/api/v1/supply/stays').query({ q: 'delta' });
    expect(bySearch.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Delta Stay']);

    const byLocation = await request(app).get('/api/v1/supply/stays').query({ location: 'Leh' });
    expect(byLocation.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Beta Stay']);

    const byStatus = await request(app).get('/api/v1/supply/stays').query({ status: 'Inactive' });
    expect(byStatus.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Gamma Stay']);

    const byRoom = await request(app)
      .get('/api/v1/supply/stays')
      .query({ roomOptionIds: [tripleSharingId] });
    expect(byRoom.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Gamma Stay']);

    const byAmenity = await request(app)
      .get('/api/v1/supply/stays')
      .query({ amenityIds: [parkingId, bonfireId] });
    expect(byAmenity.body.data.map((stay: { name: string }) => stay.name)).toEqual(['Gamma Stay']);
  });

  it('updates a stay, rejects unknown option ids and unknown stay ids', async () => {
    const created = await createStay();
    const id = created.id as string;

    const updateResponse = await request(app)
      .patch(`/api/v1/supply/stays/${id}`)
      .send({
        ...basePayload,
        name: 'The Kasauli Pines — Renovated',
        starRating: 5,
        status: 'Inactive',
        amenityIds: [
          optionId('amenity', 'Wifi'),
          optionId('amenity', 'Spa'),
          optionId('amenity', 'Bonfire'),
        ],
      });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data).toMatchObject({
      id,
      name: 'The Kasauli Pines — Renovated',
      starRating: 5,
      status: 'Inactive',
      amenities: [
        { id: optionId('amenity', 'Wifi'), name: 'Wifi' },
        { id: optionId('amenity', 'Spa'), name: 'Spa' },
        { id: optionId('amenity', 'Bonfire'), name: 'Bonfire' },
      ],
    });

    const listResponse = await request(app).get('/api/v1/supply/stays');
    expect(listResponse.body.data[0]).toMatchObject({
      id,
      name: 'The Kasauli Pines — Renovated',
      status: 'Inactive',
    });

    const missingResponse = await request(app)
      .patch('/api/v1/supply/stays/does-not-exist')
      .send(basePayload);

    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toMatchObject({
      error: { code: 'STAY_NOT_FOUND' },
    });

    const badTypeResponse = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, typeId: 'missing-type' });
    expect(badTypeResponse.status).toBe(400);
    expect(badTypeResponse.body).toMatchObject({
      error: { code: 'STAY_TYPE_INVALID' },
    });

    const wrongCategoryResponse = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, typeId: optionId('amenity', 'Wifi') });
    expect(wrongCategoryResponse.status).toBe(400);
    expect(wrongCategoryResponse.body).toMatchObject({
      error: { code: 'STAY_TYPE_INVALID' },
    });
  });

  it('attaches stay destination and location to curated destinations', async () => {
    const created = await request(app)
      .post('/api/v1/supply/stays')
      .send({
        ...basePayload,
        destinationId: himachalDestinationId,
        destination: 'stale destination text',
        locationId: kulluDestinationId,
        location: 'stale location text',
      });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      destinationId: himachalDestinationId,
      destination: 'Himachal Hills',
      locationId: kulluDestinationId,
      location: 'Kullu Valley',
    });

    const id = created.body.data.id as string;
    const updated = await request(app)
      .patch(`/api/v1/supply/stays/${id}`)
      .send({
        ...basePayload,
        destinationId: himachalDestinationId,
        destination: 'ignored',
        locationId: null,
        location: '',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      destinationId: himachalDestinationId,
      destination: 'Himachal Hills',
      locationId: null,
      location: '',
    });

    const invalidDestination = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, destinationId: 'missing-destination' });
    expect(invalidDestination.status).toBe(400);
    expect(invalidDestination.body).toMatchObject({
      error: { code: 'STAY_DESTINATION_INVALID' },
    });

    const invalidLocation = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, locationId: 'missing-location' });
    expect(invalidLocation.status).toBe(400);
    expect(invalidLocation.body).toMatchObject({
      error: { code: 'STAY_LOCATION_INVALID' },
    });
  });

  it('rejects invalid payloads', async () => {
    const missingName = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, name: '' });
    expect(missingName.status).toBe(400);
    expect(missingName.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const badRating = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, starRating: 6 });
    expect(badRating.status).toBe(400);

    const badMapUrl = await request(app)
      .post('/api/v1/supply/stays')
      .send({ ...basePayload, mapPinUrl: 'not-a-url' });
    expect(badMapUrl.status).toBe(400);
  });
});
