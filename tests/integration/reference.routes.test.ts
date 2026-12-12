import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CityReferenceModel,
  CountryReferenceModel,
  CurrencyReferenceModel,
  RegionReferenceModel,
} from '../../src/infrastructure/database/mongoose/models/reference.models.js';
import {
  closeIntegrationContext,
  createIntegrationContext,
  resetAppData,
  type IntegrationContext,
} from '../support/integration-app.js';

describe('Reference data API', () => {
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

  it('lists regions with pagination and type filtering', async () => {
    const continents = await request(context.app).get('/api/v1/regions?type=continent');

    expect(continents.status).toBe(200);
    expect(continents.body.data).toHaveLength(3);
    expect(continents.body.meta).toMatchObject({ total: 3, page: 1, limit: 20 });

    const subregions = await request(context.app).get('/api/v1/regions?type=subregion&limit=2');

    expect(subregions.status).toBe(200);
    expect(subregions.body.data).toHaveLength(2);
    expect(subregions.body.meta.total).toBe(3);
  });

  it('returns a region and its countries', async () => {
    const region = await request(context.app).get('/api/v1/regions/EU');
    expect(region.status).toBe(200);
    expect(region.body.data).toMatchObject({ id: 'EU', name: 'Europe', type: 'continent' });

    const countries = await request(context.app).get('/api/v1/regions/EU/countries');
    expect(countries.status).toBe(200);
    expect(countries.body.data.map((country: { id: string }) => country.id)).toEqual(['FR']);

    const subregionCountries = await request(context.app).get(
      '/api/v1/regions/SUB-southern-asia/countries',
    );
    expect(subregionCountries.body.data.map((country: { id: string }) => country.id)).toEqual([
      'IN',
    ]);
  });

  it('lists countries with filters and search', async () => {
    const response = await request(context.app).get('/api/v1/countries?region=EU&q=Fra');

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0]).toMatchObject({ id: 'FR', name: 'France' });
  });

  it('returns a country and its paginated cities', async () => {
    const country = await request(context.app).get('/api/v1/countries/FR');
    expect(country.status).toBe(200);
    expect(country.body.data).toMatchObject({ id: 'FR', currencies: ['EUR'] });

    const cities = await request(context.app).get('/api/v1/countries/FR/cities?limit=2');
    expect(cities.status).toBe(200);
    expect(cities.body.data).toHaveLength(2);
    expect(cities.body.meta).toMatchObject({ total: 3, limit: 2 });
  });

  it('lists cities with filters, search, and pagination', async () => {
    const page = await request(context.app).get('/api/v1/cities?country=FR&limit=2&page=2');

    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ total: 3, page: 2, limit: 2, totalPages: 2 });

    const search = await request(context.app).get('/api/v1/cities?country=FR&q=Par');
    expect(search.body.meta.total).toBe(1);
    expect(search.body.data[0]).toMatchObject({ id: 'city_paris', name: 'Paris' });
  });

  it('returns a city with resolved country, region, and currencies', async () => {
    const response = await request(context.app).get('/api/v1/cities/city_paris');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: 'city_paris',
      name: 'Paris',
      country: { id: 'FR', name: 'France' },
      region: { id: 'EU', name: 'Europe' },
    });
    expect(response.body.data.currencies).toEqual([
      expect.objectContaining({ id: 'EUR', name: 'Euro' }),
    ]);
  });

  it('returns nearby cities sorted by distance', async () => {
    const response = await request(context.app).get(
      '/api/v1/cities/near?lat=48.8566&lng=2.3522&radiusKm=100&limit=10',
    );

    expect(response.status).toBe(200);
    expect(response.body.meta.count).toBe(2);
    expect(response.body.data.map((city: { id: string }) => city.id)).toEqual([
      'city_paris',
      'city_versailles',
    ]);
    expect(response.body.data[0].distanceKm).toBe(0);
    expect(response.body.data[1].distanceKm).toBeGreaterThan(0);
  });

  it('lists and searches currencies', async () => {
    const response = await request(context.app).get('/api/v1/currencies?q=Euro');

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(1);
    expect(response.body.data[0]).toMatchObject({ id: 'EUR', name: 'Euro' });
  });

  it('creates a custom currency and rejects duplicates', async () => {
    const created = await request(context.app)
      .post('/api/v1/currencies')
      .send({ code: 'xts', name: 'Test Currency' });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      id: 'XTS',
      name: 'Test Currency',
      source: 'custom',
      symbol: 'XTS',
    });

    const fetched = await request(context.app).get('/api/v1/currencies/XTS');
    expect(fetched.status).toBe(200);

    const duplicate = await request(context.app)
      .post('/api/v1/currencies')
      .send({ code: 'XTS', name: 'Another Test Currency' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CURRENCY_ALREADY_EXISTS');
  });

  it('creates a custom region with a valid parent', async () => {
    const created = await request(context.app)
      .post('/api/v1/regions')
      .send({ name: 'Test Region', type: 'subregion', parent: 'EU' });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      id: 'SUB-custom-test-region',
      type: 'subregion',
      parent: 'EU',
      countryCount: 0,
      source: 'custom',
    });

    const invalidParent = await request(context.app)
      .post('/api/v1/regions')
      .send({ name: 'Bad Region', type: 'subregion', parent: 'IN' });

    expect(invalidParent.status).toBe(404);
    expect(invalidParent.body.error.code).toBe('REGION_NOT_FOUND');
  });

  it('creates a custom city and merges it into city search', async () => {
    const created = await request(context.app)
      .post('/api/v1/cities')
      .send({ name: 'Testville', country: 'FR', lat: 48.9, lng: 2.2 });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Testville',
      country: 'FR',
      region: 'EU',
      subregion: 'SUB-western-europe',
      source: 'custom',
    });
    expect(created.body.data.id).toMatch(/^city_custom_/);

    const search = await request(context.app).get('/api/v1/cities?q=Testville');
    expect(search.status).toBe(200);
    expect(search.body.meta.total).toBe(1);
    expect(search.body.data[0].id).toBe(created.body.data.id);
  });

  it('updates and deletes a custom city', async () => {
    const created = await request(context.app)
      .post('/api/v1/cities')
      .send({ name: 'Movable Town', country: 'FR', lat: 48.9, lng: 2.2 });
    const id = created.body.data.id as string;

    const updated = await request(context.app)
      .patch(`/api/v1/cities/${id}`)
      .send({ name: 'Moved Town', country: 'IN', admin1: 'Maharashtra' });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id,
      name: 'Moved Town',
      country: 'IN',
      region: 'AS',
      subregion: 'SUB-southern-asia',
      admin1: 'Maharashtra',
      source: 'custom',
    });

    const deleted = await request(context.app).delete(`/api/v1/cities/${id}`);
    expect(deleted.status).toBe(204);

    const missing = await request(context.app).get(`/api/v1/cities/${id}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('CITY_NOT_FOUND');
  });

  it('rejects edits and deletes for reference cities', async () => {
    const update = await request(context.app)
      .patch('/api/v1/cities/city_paris')
      .send({ name: 'Changed Paris' });
    expect(update.status).toBe(403);
    expect(update.body.error.code).toBe('REFERENCE_CITY_READ_ONLY');

    const remove = await request(context.app).delete('/api/v1/cities/city_paris');
    expect(remove.status).toBe(403);
    expect(remove.body.error.code).toBe('REFERENCE_CITY_READ_ONLY');
  });

  it('requires a complete coordinate pair and at least one change', async () => {
    const empty = await request(context.app)
      .post('/api/v1/cities')
      .send({ name: 'Patchable', country: 'FR', lat: 48.9, lng: 2.2 });
    const id = empty.body.data.id as string;

    const noFields = await request(context.app).patch(`/api/v1/cities/${id}`).send({});
    expect(noFields.status).toBe(400);
    expect(noFields.body.error.code).toBe('VALIDATION_ERROR');

    const partialCoordinates = await request(context.app)
      .patch(`/api/v1/cities/${id}`)
      .send({ lat: 49 });
    expect(partialCoordinates.status).toBe(400);
    expect(partialCoordinates.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects page limits above 100', async () => {
    const response = await request(context.app).get('/api/v1/cities?limit=101');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not mutate reference collections when creating custom records', async () => {
    const countReference = async () =>
      Promise.all([
        RegionReferenceModel.countDocuments().exec(),
        CountryReferenceModel.countDocuments().exec(),
        CurrencyReferenceModel.countDocuments().exec(),
        CityReferenceModel.countDocuments().exec(),
      ]);

    const before = await countReference();

    await request(context.app)
      .post('/api/v1/currencies')
      .send({ code: 'XTS', name: 'Test Currency' })
      .expect(201);
    await request(context.app)
      .post('/api/v1/regions')
      .send({ name: 'Test Region', type: 'subregion', parent: 'EU' })
      .expect(201);
    await request(context.app)
      .post('/api/v1/cities')
      .send({ name: 'Testville', country: 'FR', lat: 48.9, lng: 2.2 })
      .expect(201);

    const after = await countReference();

    expect(after).toEqual(before);
  });
});
