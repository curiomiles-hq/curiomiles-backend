import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { serviceInventoryModelList } from '../../src/infrastructure/database/mongoose/models/service-inventory.models.js';
import {
  ensureInternalAdmin,
  seedDefaultInternalRoles,
  type SeededInternalRoles,
} from '../../src/infrastructure/database/seed/internal-access.seeder.js';
import {
  closeIntegrationContext,
  createIntegrationContext,
  type IntegrationContext,
} from '../support/integration-app.js';

const ADMIN_EMAIL = 'services.admin@curiomiles.com';
const ADMIN_PASSWORD = 'services-admin-password-123';

const stayPayload = {
  type: 'stay',
  name: 'Paris Riverside Hotel',
  supplierName: 'Riverside Hospitality',
  destination: { cityId: 'city_paris' },
  description: 'Boutique property near the river.',
  status: 'active',
  stayDetails: {
    propertyType: 'hotel',
    starRating: 4,
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: ['Breakfast', 'Wi-Fi', 'Airport pickup'],
    meals: ['breakfast', 'dinner'],
    images: [
      'https://cdn.curiomiles.com/stays/paris-riverside-1.jpg',
      'https://cdn.curiomiles.com/stays/paris-riverside-2.jpg',
    ],
  },
};

const vehiclePayload = {
  type: 'vehicle',
  name: 'Tempo Traveller - 12 Seater',
  supplierName: 'Himalaya Fleet',
  destination: { cityId: 'city_paris' },
  vehicleDetails: {
    vehicleType: 'van',
    model: 'Force Traveller',
    seatCapacity: 12,
    driverIncluded: true,
    airConditioned: true,
    images: ['https://cdn.curiomiles.com/vehicles/tempo-traveller-1.jpg'],
  },
};

const activityPayload = {
  type: 'activity',
  name: 'Versailles Skip-the-Line Tour',
  supplierName: 'Paris Experience Co.',
  destination: { cityId: 'city_versailles' },
  activityDetails: {
    category: 'culture',
    durationHours: 3,
    difficulty: 'easy',
    minParticipants: 1,
    maxParticipants: 15,
    inclusions: ['Entry ticket', 'Guide'],
    images: ['https://cdn.curiomiles.com/activities/versailles-tour-1.jpg'],
  },
};

describe('Service inventory API', () => {
  let context: IntegrationContext;
  let seeded: SeededInternalRoles;
  let adminToken: string;

  beforeAll(async () => {
    context = await createIntegrationContext();
    await Promise.all(serviceInventoryModelList.map((model) => model.init()));

    seeded = await seedDefaultInternalRoles();
    await ensureInternalAdmin({
      name: 'Services Admin',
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
    await Promise.all(serviceInventoryModelList.map((model) => model.deleteMany({})));
  });

  async function login(email: string, password: string): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email, password });
    expect(response.status).toBe(200);
    return response.body.data.accessToken as string;
  }

  async function createService(payload: Record<string, unknown>) {
    const response = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(response.status).toBe(201);
    return response.body.data;
  }

  it('onboards stays, vehicles, and activities with DMS snapshots', async () => {
    const stay = await createService(stayPayload);
    const vehicle = await createService(vehiclePayload);
    const activity = await createService(activityPayload);

    for (const service of [stay, vehicle, activity]) {
      expect(service.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    }

    expect(stay).toMatchObject({
      type: 'stay',
      name: 'Paris Riverside Hotel',
      destination: {
        cityId: 'city_paris',
        name: 'Paris',
        countryName: 'France',
        regionName: 'Europe',
      },
      stayDetails: {
        propertyType: 'hotel',
        starRating: 4,
        meals: ['breakfast', 'dinner'],
      },
    });
    expect(stay.stayDetails.amenities).toContain('Breakfast');
    expect(stay.stayDetails.images).toHaveLength(2);
    expect(stay).not.toHaveProperty('basePrice');
    expect(stay).not.toHaveProperty('currency');
    expect(stay).not.toHaveProperty('rateUnit');

    expect(vehicle.vehicleDetails).toMatchObject({
      vehicleType: 'van',
      seatCapacity: 12,
      driverIncluded: true,
    });
    expect(vehicle.vehicleDetails.images).toHaveLength(1);
    expect(vehicle.vehicleDetails).not.toHaveProperty('registrationNumber');
    expect(activity).toMatchObject({
      type: 'activity',
      activityDetails: { category: 'culture', difficulty: 'easy' },
    });
    expect(activity.activityDetails.images).toHaveLength(1);

    const stayList = await request(context.app)
      .get('/api/v1/internal/service-inventory')
      .query({ type: 'stay', q: 'Paris' })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(stayList.status).toBe(200);
    expect(stayList.body.meta.total).toBe(1);
    expect(stayList.body.data[0].id).toBe(stay.id);

    const vehicleList = await request(context.app)
      .get('/api/v1/internal/service-inventory')
      .query({ type: 'vehicle', status: 'active' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(vehicleList.body.meta.total).toBe(1);
    expect(vehicleList.body.data[0].vehicleDetails.model).toBe('Force Traveller');
  });

  it('updates a service and validates type-specific details and destinations', async () => {
    const stay = await createService(stayPayload);

    const updated = await request(context.app)
      .patch(`/api/v1/internal/service-inventory/${stay.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Paris Riverside Hotel & Spa',
        status: 'inactive',
        stayDetails: {
          ...stayPayload.stayDetails,
          starRating: 5,
          amenities: ['Breakfast', 'Spa', 'Wi-Fi'],
          meals: ['breakfast', 'lunch', 'dinner'],
          images: ['https://cdn.curiomiles.com/stays/paris-riverside-1.jpg'],
        },
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      name: 'Paris Riverside Hotel & Spa',
      status: 'inactive',
      stayDetails: {
        starRating: 5,
        meals: ['breakfast', 'lunch', 'dinner'],
      },
    });
    expect(updated.body.data.stayDetails.amenities).toContain('Spa');
    expect(updated.body.data.stayDetails.images).toHaveLength(1);

    const missingDetails = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'stay',
        name: 'Incomplete Stay',
        supplierName: 'Test Supplier',
        destination: { cityId: 'city_paris' },
      });
    expect(missingDetails.status).toBe(400);
    expect(missingDetails.body.error.code).toBe('SERVICE_DETAILS_REQUIRED');

    const badDestination = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...stayPayload,
        destination: { cityId: 'city_missing' },
      });
    expect(badDestination.status).toBe(400);
    expect(badDestination.body.error.code).toBe('SERVICE_DESTINATION_NOT_FOUND');
  });

  it('requires a destination and supports bike vehicles with media', async () => {
    const vehicleWithoutDestination: Record<string, unknown> = { ...vehiclePayload };
    delete vehicleWithoutDestination.destination;

    const missingDestination = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(vehicleWithoutDestination);
    expect(missingDestination.status).toBe(400);
    expect(missingDestination.body.error.code).toBe('VALIDATION_ERROR');

    const nullDestination = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...vehiclePayload, destination: null });
    expect(nullDestination.status).toBe(400);
    expect(nullDestination.body.error.code).toBe('VALIDATION_ERROR');

    const bike = await createService({
      ...vehiclePayload,
      name: 'Himalayan Bike Rental',
      vehicleDetails: {
        ...vehiclePayload.vehicleDetails,
        vehicleType: 'bike',
        model: 'Royal Enfield Himalayan',
        seatCapacity: 2,
        images: ['https://cdn.curiomiles.com/vehicles/himalayan-1.jpg'],
      },
    });
    expect(bike.vehicleDetails).toMatchObject({
      vehicleType: 'bike',
      model: 'Royal Enfield Himalayan',
    });
    expect(bike.vehicleDetails.images).toHaveLength(1);

    const clearedDestination = await request(context.app)
      .patch(`/api/v1/internal/service-inventory/${bike.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ destination: null });
    expect(clearedDestination.status).toBe(400);
    expect(clearedDestination.body.error.code).toBe('VALIDATION_ERROR');

    const badVehicleImage = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...vehiclePayload,
        vehicleDetails: { ...vehiclePayload.vehicleDetails, images: ['not-a-url'] },
      });
    expect(badVehicleImage.status).toBe(400);
    expect(badVehicleImage.body.error.code).toBe('INVALID_VEHICLE_IMAGES');

    const badActivityImage = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...activityPayload,
        activityDetails: { ...activityPayload.activityDetails, images: ['not-a-url'] },
      });
    expect(badActivityImage.status).toBe(400);
    expect(badActivityImage.body.error.code).toBe('INVALID_ACTIVITY_IMAGES');
  });

  it('filters service inventory by destination, type details, and media', async () => {
    await createService(stayPayload);
    await createService(vehiclePayload);
    await createService(activityPayload);
    await createService({
      ...vehiclePayload,
      name: 'Coastal Bike Rental',
      supplierName: 'Coastal Cycles',
      vehicleDetails: {
        ...vehiclePayload.vehicleDetails,
        vehicleType: 'bike',
        images: [],
      },
    });

    const list = async (query: Record<string, string>) => {
      const response = await request(context.app)
        .get('/api/v1/internal/service-inventory')
        .query(query)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
      return response.body;
    };

    const byDestination = await list({ destinationId: 'city_paris' });
    expect(byDestination.meta.total).toBe(3);
    expect(
      byDestination.data.every(
        (service: { destination: { cityId: string } }) =>
          service.destination.cityId === 'city_paris',
      ),
    ).toBe(true);

    const destinationOptions = await request(context.app)
      .get('/api/v1/internal/service-inventory/destinations')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(destinationOptions.status).toBe(200);
    expect(
      destinationOptions.body.data.map((destination: { name: string }) => destination.name),
    ).toEqual(['Paris', 'Versailles']);

    const byVehicleType = await list({ type: 'vehicle', vehicleType: 'bike' });
    expect(byVehicleType.meta.total).toBe(1);
    expect(byVehicleType.data[0].vehicleDetails.vehicleType).toBe('bike');

    const byActivityCategory = await list({ type: 'activity', activityCategory: 'culture' });
    expect(byActivityCategory.meta.total).toBe(1);

    const withMedia = await list({ media: 'with_media' });
    expect(withMedia.meta.total).toBe(3);

    const withoutMedia = await list({ media: 'without_media' });
    expect(withoutMedia.meta.total).toBe(1);
    expect(withoutMedia.data[0].name).toBe('Coastal Bike Rental');

    const allTypes = await list({});
    expect(allTypes.meta.total).toBe(4);
    expect(
      [...new Set(allTypes.data.map((service: { type: string }) => service.type))].sort(),
    ).toEqual(['activity', 'stay', 'vehicle']);

    const firstPage = await list({ page: '1', limit: '3' });
    expect(firstPage.meta.total).toBe(4);
    expect(firstPage.data).toHaveLength(3);

    const secondPage = await list({ page: '2', limit: '3' });
    expect(secondPage.meta.total).toBe(4);
    expect(secondPage.data).toHaveLength(1);
  });

  it('lets viewers read service inventory but not onboard services', async () => {
    const viewerRole = seeded.roles.find((role) => role.code === 'VIEWER');
    expect(viewerRole).toBeDefined();

    const createdUser = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Services Viewer',
        email: 'services.viewer@curiomiles.com',
        password: 'services-viewer-password-123',
        roleIds: [viewerRole?._id],
      });
    expect(createdUser.status).toBe(201);

    const viewerToken = await login(
      'services.viewer@curiomiles.com',
      'services-viewer-password-123',
    );

    const canRead = await request(context.app)
      .get('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(canRead.status).toBe(200);

    const cannotCreate = await request(context.app)
      .post('/api/v1/internal/service-inventory')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send(stayPayload);
    expect(cannotCreate.status).toBe(403);
    expect(cannotCreate.body.error.code).toBe('ACCESS_DENIED');
  });

  it('requires authentication for service inventory', async () => {
    const response = await request(context.app).get('/api/v1/internal/service-inventory');
    expect(response.status).toBe(401);
  });
});
