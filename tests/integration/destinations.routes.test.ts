import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  closeIntegrationContext,
  createIntegrationContext,
  resetAppData,
  type IntegrationContext,
} from '../support/integration-app.js';

const DESTINATION_PAYLOAD = {
  name: 'Paris City Break',
  slug: 'paris-city-break',
  description: 'A long weekend in Paris.',
  countryId: 'FR',
  cityId: 'city_paris',
  tags: ['City', 'Europe'],
  status: 'published',
};

describe('Destinations API', () => {
  let context: IntegrationContext;

  beforeAll(async () => {
    context = await createIntegrationContext();
  }, 180_000);

  afterAll(async () => {
    await closeIntegrationContext(context);
  });

  beforeEach(async () => {
    await resetAppData();
  });

  it('creates a destination and copies country/city geography', async () => {
    const response = await request(context.app)
      .post('/api/v1/destinations')
      .send(DESTINATION_PAYLOAD);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: 'Paris City Break',
      slug: 'paris-city-break',
      countryId: 'FR',
      cityId: 'city_paris',
      regionId: 'EU',
      subregionId: 'SUB-western-europe',
      status: 'published',
      tags: ['city', 'europe'],
    });
    expect(response.body.data.lat).toBe(48.8566);
    expect(response.body.data.lng).toBe(2.3522);
    expect(response.body.data.location).toEqual({
      type: 'Point',
      coordinates: [2.3522, 48.8566],
    });
  });

  it('lists destinations with filters and pagination', async () => {
    await request(context.app).post('/api/v1/destinations').send(DESTINATION_PAYLOAD);
    await request(context.app)
      .post('/api/v1/destinations')
      .send({
        name: 'Mumbai Markets',
        slug: 'mumbai-markets',
        countryId: 'IN',
        cityId: 'city_mumbai',
        tags: ['markets'],
        status: 'draft',
      })
      .expect(201);

    const filtered = await request(context.app).get(
      '/api/v1/destinations?country=FR&tag=city&status=published',
    );

    expect(filtered.status).toBe(200);
    expect(filtered.body.meta.total).toBe(1);
    expect(filtered.body.data[0].slug).toBe('paris-city-break');

    const paged = await request(context.app).get('/api/v1/destinations?limit=1&page=2');
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta).toMatchObject({ total: 2, page: 2, limit: 1, totalPages: 2 });
  });

  it('fetches, updates, and deletes a destination', async () => {
    const created = await request(context.app)
      .post('/api/v1/destinations')
      .send(DESTINATION_PAYLOAD)
      .expect(201);
    const id = created.body.data.id as string;

    const fetched = await request(context.app).get(`/api/v1/destinations/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.id).toBe(id);

    const updated = await request(context.app)
      .patch(`/api/v1/destinations/${id}`)
      .send({ name: 'Paris Weekend', status: 'draft', tags: ['Weekend'] });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Paris Weekend',
      slug: 'paris-city-break',
      status: 'draft',
      tags: ['weekend'],
    });

    const moved = await request(context.app)
      .patch(`/api/v1/destinations/${id}`)
      .send({ lat: 48.8, lng: 2.3 });

    expect(moved.status).toBe(200);
    expect(moved.body.data.lat).toBe(48.8);
    expect(moved.body.data.lng).toBe(2.3);

    await request(context.app).delete(`/api/v1/destinations/${id}`).expect(204);
    await request(context.app).get(`/api/v1/destinations/${id}`).expect(404);
  });

  it('rejects a city that does not belong to the country', async () => {
    const response = await request(context.app).post('/api/v1/destinations').send({
      name: 'Wrong City',
      countryId: 'IN',
      cityId: 'city_paris',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CITY_COUNTRY_MISMATCH');
  });

  it('rejects an unknown country', async () => {
    const response = await request(context.app)
      .post('/api/v1/destinations')
      .send({ name: 'Nowhere', countryId: 'ZZ' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('COUNTRY_NOT_FOUND');
  });

  it('rejects a subregion that does not belong to the region', async () => {
    const response = await request(context.app)
      .post('/api/v1/destinations')
      .send({ name: 'Bad Region', countryId: 'FR', regionId: 'AS' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('REGION_PARENT_MISMATCH');
  });

  it('rejects duplicate slugs', async () => {
    await request(context.app).post('/api/v1/destinations').send(DESTINATION_PAYLOAD);

    const duplicate = await request(context.app)
      .post('/api/v1/destinations')
      .send({ ...DESTINATION_PAYLOAD, name: 'Another Paris Break' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DESTINATION_SLUG_ALREADY_EXISTS');
  });

  it('supports country-only destinations with country coordinates', async () => {
    const response = await request(context.app)
      .post('/api/v1/destinations')
      .send({ name: 'Country Only', countryId: 'FR' });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      regionId: 'EU',
      subregionId: 'SUB-western-europe',
      cityId: null,
      lat: 46,
      lng: 2,
    });
  });

  it('rejects invalid pagination limits', async () => {
    const response = await request(context.app).get('/api/v1/destinations?limit=101');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
