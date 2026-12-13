import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { serviceInventoryModelList } from '../../src/infrastructure/database/mongoose/models/service-inventory.models.js';
import {
  TripBatchModel,
  TripCostingModel,
} from '../../src/infrastructure/database/mongoose/models/trip-departure.models.js';
import { TripModel } from '../../src/infrastructure/database/mongoose/models/trip.models.js';
import {
  ensureInternalAdmin,
  seedDefaultInternalRoles,
} from '../../src/infrastructure/database/seed/internal-access.seeder.js';
import {
  closeIntegrationContext,
  createIntegrationContext,
  type IntegrationContext,
} from '../support/integration-app.js';

const ADMIN_EMAIL = 'departures.admin@curiomiles.com';
const ADMIN_PASSWORD = 'departures-admin-password-123';

describe('Departures & Costing API', () => {
  let context: IntegrationContext;
  let adminToken: string;

  beforeAll(async () => {
    context = await createIntegrationContext();
    const seeded = await seedDefaultInternalRoles();
    await ensureInternalAdmin({
      name: 'Departures Admin',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      superAdminRoleId: seeded.superAdminRoleId,
    });
    adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  }, 180_000);

  afterAll(async () => {
    await closeIntegrationContext(context);
  });

  beforeEach(async () => {
    await Promise.all([
      TripModel.deleteMany({}),
      TripCostingModel.deleteMany({}),
      TripBatchModel.deleteMany({}),
      ...serviceInventoryModelList.map((model) => model.deleteMany({})),
    ]);
  });

  async function login(email: string, password: string): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email, password });
    expect(response.status).toBe(200);
    return response.body.data.accessToken as string;
  }

  async function createTrip(): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Departures Test Trip', slug: 'departures-test-trip' });
    expect(response.status).toBe(201);
    return response.body.data.productId as string;
  }

  async function createVehicle(): Promise<{ id: string; name: string }> {
    const response = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'vehicle',
        name: 'Tempo Traveller',
        supplierName: 'Himalaya Fleet',
        destination: { cityId: 'city_paris' },
        vehicleDetails: {
          vehicleType: 'van',
          model: 'Force Traveller',
          seatCapacity: 12,
          driverIncluded: true,
          airConditioned: true,
          images: [],
        },
      });
    expect(response.status).toBe(201);
    return { id: response.body.data.id as string, name: response.body.data.name as string };
  }

  it('manages general costing, batches, dynamic overrides, and replication', async () => {
    const tripId = await createTrip();

    const costing = await request(context.app)
      .put(`/api/v1/internal/trips/${tripId}/costing`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lines: [
          {
            id: 'line-accommodation-double',
            category: 'accommodation',
            sharing: 'double',
            label: '',
            costToUs: 5000,
            baseCost: 7000,
            slashedCost: 8000,
            cost: 6500,
          },
          {
            id: 'line-accommodation-triple',
            category: 'accommodation',
            sharing: 'triple',
            label: 'Triple room',
            costToUs: 4500,
            baseCost: 6000,
            slashedCost: 7000,
            cost: 5500,
          },
        ],
      });

    expect(costing.status).toBe(200);
    expect(costing.body.data.lines).toHaveLength(2);
    expect(costing.body.data.lines[0]).toMatchObject({
      category: 'accommodation',
      label: 'Double sharing',
      costToUs: 5000,
      cost: 6500,
    });
    expect(costing.body.data.lines[1]).toMatchObject({
      category: 'accommodation',
      sharing: 'triple',
      label: 'Triple room',
      costToUs: 4500,
    });

    const fetchedCosting = await request(context.app)
      .get(`/api/v1/internal/trips/${tripId}/costing`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(fetchedCosting.status).toBe(200);
    expect(fetchedCosting.body.data.lines).toHaveLength(2);

    const firstBatch = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startDate: '2026-12-12', endDate: '2026-12-16' });
    expect(firstBatch.status).toBe(201);
    expect(firstBatch.body.data.lines).toHaveLength(2);

    const secondBatch = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startDate: '2026-12-18', endDate: '2026-12-22' });
    expect(secondBatch.status).toBe(201);
    expect(secondBatch.body.data.lines).toHaveLength(2);

    const dynamic = await request(context.app)
      .patch(`/api/v1/internal/trips/${tripId}/departures/${secondBatch.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lines: [
          {
            category: 'accommodation',
            sharing: 'single',
            label: '',
            costToUs: 9000,
            baseCost: 12000,
            slashedCost: 14000,
            cost: 11000,
          },
        ],
      });
    expect(dynamic.status).toBe(200);
    expect(dynamic.body.data.lines).toHaveLength(1);
    expect(dynamic.body.data.lines[0]).toMatchObject({ sharing: 'single', cost: 11000 });

    const afterDynamic = await request(context.app)
      .get(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(afterDynamic.status).toBe(200);
    expect(afterDynamic.body.data).toHaveLength(2);
    expect(afterDynamic.body.data[0].lines).toHaveLength(2);
    expect(afterDynamic.body.data[1].lines).toHaveLength(1);

    const replicated = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures/replicate-costing`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(replicated.status).toBe(200);
    expect(replicated.body.data).toHaveLength(2);
    for (const batch of replicated.body.data) {
      expect(batch.lines).toHaveLength(2);
      expect(batch.lines[0]).toMatchObject({ label: 'Double sharing' });
    }

    const duplicateDates = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startDate: '2026-12-12', endDate: '2026-12-16' });
    expect(duplicateDates.status).toBe(409);
    expect(duplicateDates.body.error.code).toBe('TRIP_BATCH_ALREADY_EXISTS');

    const invalidRange = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ startDate: '2026-12-22', endDate: '2026-12-18' });
    expect(invalidRange.status).toBe(400);
    expect(invalidRange.body.error.code).toBe('INVALID_TRIP_BATCH_DATES');

    const deleted = await request(context.app)
      .delete(`/api/v1/internal/trips/${tripId}/departures/${secondBatch.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);

    const finalList = await request(context.app)
      .get(`/api/v1/internal/trips/${tripId}/departures`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(finalList.body.data).toHaveLength(1);
  });

  it('validates transport vehicles and requires general costing before replication', async () => {
    const tripId = await createTrip();

    const missingVehicle = await request(context.app)
      .put(`/api/v1/internal/trips/${tripId}/costing`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lines: [
          {
            category: 'transport',
            vehicleId: 'vehicle_missing',
            costToUs: 100,
            baseCost: 200,
            slashedCost: 250,
            cost: 150,
          },
        ],
      });
    expect(missingVehicle.status).toBe(400);
    expect(missingVehicle.body.error.code).toBe('TRIP_COSTING_VEHICLE_NOT_FOUND');

    const noCosting = await request(context.app)
      .post(`/api/v1/internal/trips/${tripId}/departures/replicate-costing`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(noCosting.status).toBe(400);
    expect(noCosting.body.error.code).toBe('TRIP_COSTING_REQUIRED');

    const vehicle = await createVehicle();

    const mixedCosting = await request(context.app)
      .put(`/api/v1/internal/trips/${tripId}/costing`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lines: [
          {
            category: 'accommodation',
            sharing: 'double',
            costToUs: 5000,
            baseCost: 7000,
            slashedCost: 8000,
            cost: 6500,
          },
          {
            category: 'transport',
            vehicleId: vehicle.id,
            costToUs: 2000,
            baseCost: 3000,
            slashedCost: 3500,
            cost: 2800,
          },
        ],
      });
    expect(mixedCosting.status).toBe(400);
    expect(mixedCosting.body.error.code).toBe('MIXED_TRIP_COSTING_CATEGORIES');

    const transportCosting = await request(context.app)
      .put(`/api/v1/internal/trips/${tripId}/costing`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lines: [
          {
            category: 'transport',
            vehicleId: vehicle.id,
            costToUs: 2000,
            baseCost: 3000,
            slashedCost: 3500,
            cost: 2800,
          },
        ],
      });
    expect(transportCosting.status).toBe(200);
    expect(transportCosting.body.data.lines[0]).toMatchObject({
      category: 'transport',
      vehicleId: vehicle.id,
      vehicleName: 'Tempo Traveller',
      label: 'Tempo Traveller',
    });

    const missingTrip = await request(context.app)
      .get('/api/v1/internal/trips/trip_missing/costing')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingTrip.status).toBe(404);
    expect(missingTrip.body.error.code).toBe('TRIP_NOT_FOUND');
  });

  it('requires authentication for departures and costing', async () => {
    const response = await request(context.app).get('/api/v1/internal/trips/any/costing');
    expect(response.status).toBe(401);
  });
});
