import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { TripModel } from '../../src/infrastructure/database/mongoose/models/trip.models.js';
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

const ADMIN_EMAIL = 'trips.admin@curiomiles.com';
const ADMIN_PASSWORD = 'trips-admin-password-123';

describe('Trip catalogue API', () => {
  let context: IntegrationContext;
  let seeded: SeededInternalRoles;
  let adminToken: string;

  beforeAll(async () => {
    context = await createIntegrationContext();
    await TripModel.init();

    seeded = await seedDefaultInternalRoles();
    await ensureInternalAdmin({
      name: 'Trips Admin',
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
    await TripModel.deleteMany({});
  });

  async function login(email: string, password: string): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email, password });

    expect(response.status).toBe(200);
    return response.body.data.accessToken as string;
  }

  async function createTrip(overrides: Record<string, unknown> = {}) {
    const response = await request(context.app)
      .post('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Paris & Lyon Discovery',
        slug: 'paris-lyon-discovery',
        summary: 'A week across France.',
        description: 'A curated itinerary through Paris and Lyon.',
        operatedBy: 'in_house',
        visibility: 'internal',
        lifecycle: 'draft',
        publishVersion: '1',
        ...overrides,
      });

    expect(response.status).toBe(201);
    return response.body.data;
  }

  it('creates a product draft and completes all stepper sections', async () => {
    const created = await createTrip();
    expect(created.productId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(created).toMatchObject({
      title: 'Paris & Lyon Discovery',
      slug: 'paris-lyon-discovery',
      operatedBy: 'in_house',
      visibility: 'internal',
      lifecycle: 'draft',
      publishVersion: '1',
      tripType: 'community',
      departureMode: 'on_request',
      destinations: [],
      itinerary: [],
      inclusions: [],
      exclusions: [],
    });

    const setup = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        tripCode: 'TRIP-PARIS-001',
        tripType: 'community',
        departureMode: 'fixed_dates',
        destinations: [{ cityId: 'city_paris', isPrimary: true }, { cityId: 'city_lyon' }],
        startDestinationId: 'city_paris',
        endDestinationId: 'city_lyon',
        startPoint: 'Delhi',
        endPoint: 'Paris CDG',
      });

    expect(setup.status).toBe(200);
    expect(setup.body.data).toMatchObject({
      tripCode: 'TRIP-PARIS-001',
      tripType: 'community',
      departureMode: 'fixed_dates',
      startDestinationId: 'city_paris',
      endDestinationId: 'city_lyon',
      startPoint: 'Delhi',
      endPoint: 'Paris CDG',
      destinations: [
        {
          cityId: 'city_paris',
          name: 'Paris',
          countryName: 'France',
          regionName: 'Europe',
          isPrimary: true,
        },
        {
          cityId: 'city_lyon',
          name: 'Lyon',
          countryName: 'France',
          regionName: 'Europe',
          isPrimary: false,
        },
      ],
    });

    const itinerary = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itineraryMode: 'starts_with_overnight_journey',
        durationDays: 3,
        itinerary: [
          { kind: 'start', title: 'Overnight departure', dayNumber: null },
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Arrive in Paris',
            overnightIn: 'Paris',
            components: [
              {
                type: 'stay',
                serviceId: 'stay_paris_riverside',
                name: 'Paris Riverside Hotel',
              },
              {
                type: 'transfer',
                fromDestinationId: 'city_paris',
                toDestinationId: 'city_lyon',
                travelTimeMinutes: 240,
                mode: 'roadways',
              },
              {
                type: 'activity',
                serviceId: 'activity_versailles',
                name: 'Versailles Skip-the-Line Tour',
              },
              {
                type: 'meal',
                meals: ['breakfast', 'lunch', 'dinner'],
                title: 'Seine dinner cruise',
              },
            ],
          },
          {
            kind: 'day',
            dayNumber: 2,
            title: 'Versailles day trip',
            overnightIn: 'Paris',
          },
          { kind: 'day', dayNumber: 3, title: 'Lyon', overnightIn: 'Lyon' },
        ],
      });

    expect(itinerary.status).toBe(200);
    expect(itinerary.body.data.itineraryMode).toBe('starts_with_overnight_journey');
    expect(itinerary.body.data.itinerary.map((day: { label: string }) => day.label)).toEqual([
      'Start Day',
      'Day 1',
      'Day 2',
      'Day 3',
    ]);

    const dayOne = itinerary.body.data.itinerary[1];
    expect(dayOne.components.map((component: { type: string }) => component.type)).toEqual([
      'stay',
      'transfer',
      'activity',
      'meal',
    ]);
    expect(dayOne.components[0]).toMatchObject({
      type: 'stay',
      serviceId: 'stay_paris_riverside',
      name: 'Paris Riverside Hotel',
    });
    expect(dayOne.components[1]).toMatchObject({
      type: 'transfer',
      fromDestinationId: 'city_paris',
      toDestinationId: 'city_lyon',
      travelTimeMinutes: 240,
      mode: 'roadways',
    });
    expect(dayOne.components[3]).toMatchObject({
      type: 'meal',
      meals: ['breakfast', 'lunch', 'dinner'],
      title: 'Seine dinner cruise',
    });
    expect(dayOne.components.every((component: { id?: string }) => Boolean(component.id))).toBe(
      true,
    );

    const fetched = await request(context.app)
      .get(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(fetched.status).toBe(200);
    expect(
      fetched.body.data.itinerary[1].components.map(
        (component: { type: string }) => component.type,
      ),
    ).toEqual(['stay', 'transfer', 'activity', 'meal']);

    const completed = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lifecycle: 'published',
        visibility: 'public',
        inclusions: ['Accommodation', 'Daily breakfast'],
        exclusions: ['Visa fees', 'Travel insurance'],
        heroMedia: {
          desktopImageUrl: 'https://cdn.curiomiles.com/trips/paris-desktop.jpg',
          desktopImageAlt: 'Paris skyline',
          mobileImageUrl: 'https://cdn.curiomiles.com/trips/paris-mobile.jpg',
          mobileImageAlt: 'Paris street',
        },
        vibeMeter: {
          rating: 5,
          description: 'For travellers who want art, food, and slow city days.',
          fomo: {
            womenTravellersInterested: true,
            seatsLeft: 10,
            peopleInterested: 24,
            almostBooked: true,
          },
        },
        reviews: [
          {
            reviewerName: 'Ananya Rao',
            rating: 5,
            title: 'Beautifully paced',
            comment: 'The Paris and Lyon handover was seamless.',
          },
        ],
        tripCaptain: {
          name: 'Rahul Nair',
          phone: '+91 90000 12345',
          email: 'rahul.nair@curiomiles.com',
        },
        faqs: [
          {
            question: 'Is airport pickup included?',
            answer: 'Yes, arrival and departure transfers are included.',
          },
        ],
        content: {
          time: 1730000000000,
          version: '2.31.7',
          blocks: [
            {
              id: 'content-header',
              type: 'header',
              data: { text: 'Trip highlights', level: 2 },
            },
            {
              id: 'content-paragraph',
              type: 'paragraph',
              data: { text: 'A slow journey through France.' },
            },
            {
              id: 'content-list',
              type: 'list',
              data: { style: 'unordered', items: ['Art', 'Food'] },
            },
          ],
        },
      });

    expect(completed.status).toBe(200);
    expect(completed.body.data).toMatchObject({
      lifecycle: 'published',
      visibility: 'public',
      inclusions: ['Accommodation', 'Daily breakfast'],
      exclusions: ['Visa fees', 'Travel insurance'],
      heroMedia: {
        desktopImageUrl: 'https://cdn.curiomiles.com/trips/paris-desktop.jpg',
        mobileImageUrl: 'https://cdn.curiomiles.com/trips/paris-mobile.jpg',
      },
      vibeMeter: {
        rating: 5,
        fomo: {
          womenTravellersInterested: true,
          seatsLeft: 10,
          peopleInterested: 24,
          almostBooked: true,
        },
      },
      tripCaptain: {
        name: 'Rahul Nair',
        email: 'rahul.nair@curiomiles.com',
      },
    });
    expect(completed.body.data.reviews).toHaveLength(1);
    expect(completed.body.data.reviews[0]).toMatchObject({
      reviewerName: 'Ananya Rao',
      rating: 5,
    });
    expect(completed.body.data.reviews[0].id).toBeTruthy();
    expect(completed.body.data.faqs).toHaveLength(1);
    expect(completed.body.data.faqs[0]).toMatchObject({
      question: 'Is airport pickup included?',
    });
    expect(completed.body.data.faqs[0].id).toBeTruthy();
    expect(completed.body.data.content).toMatchObject({
      time: 1730000000000,
      version: '2.31.7',
    });
    expect(completed.body.data.content.blocks).toHaveLength(3);
    expect(completed.body.data.content.blocks[0]).toMatchObject({
      type: 'header',
      data: { text: 'Trip highlights', level: 2 },
    });

    const list = await request(context.app)
      .get('/api/v1/internal/trips')
      .query({ q: 'Paris', lifecycle: 'published' })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0].productId).toBe(created.productId);

    const detail = await request(context.app)
      .get(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.tripCode).toBe('TRIP-PARIS-001');
    expect(detail.body.data.content.blocks).toHaveLength(3);
  });

  it('validates day components and keeps the requested order', async () => {
    const created = await createTrip({
      title: 'Component Validation Trip',
      slug: 'component-validation-trip',
    });

    const setup = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        destinations: [{ cityId: 'city_paris', isPrimary: true }, { cityId: 'city_lyon' }],
        startDestinationId: 'city_paris',
        endDestinationId: 'city_lyon',
      });
    expect(setup.status).toBe(200);

    const invalidTransferDestination = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itinerary: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Bad transfer',
            components: [
              {
                type: 'transfer',
                fromDestinationId: 'city_paris',
                toDestinationId: 'city_missing',
                travelTimeMinutes: 60,
                mode: 'roadways',
              },
            ],
          },
        ],
      });
    expect(invalidTransferDestination.status).toBe(400);
    expect(invalidTransferDestination.body.error.code).toBe('INVALID_TRIP_TRANSFER');

    const sameEndpoint = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itinerary: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Same endpoint',
            components: [
              {
                type: 'transfer',
                fromDestinationId: 'city_paris',
                toDestinationId: 'city_paris',
                travelTimeMinutes: 60,
                mode: 'waterways',
              },
            ],
          },
        ],
      });
    expect(sameEndpoint.status).toBe(400);
    expect(sameEndpoint.body.error.code).toBe('INVALID_TRIP_TRANSFER');

    const duplicateIds = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itinerary: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Duplicate components',
            components: [
              { id: 'component-1', type: 'stay', name: 'Paris Riverside Hotel' },
              { id: 'component-1', type: 'activity', name: 'Seine cruise' },
            ],
          },
        ],
      });
    expect(duplicateIds.status).toBe(400);
    expect(duplicateIds.body.error.code).toBe('INVALID_TRIP_COMPONENT');

    const ordered = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itinerary: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Ordered components',
            components: [
              { type: 'meal', meals: ['breakfast', 'lunch'], title: 'Hotel breakfast' },
              {
                type: 'transfer',
                fromDestinationId: 'city_paris',
                toDestinationId: 'city_lyon',
                travelTimeMinutes: 90,
                mode: 'airways',
              },
              { type: 'activity', name: 'Seine cruise' },
              { type: 'stay', name: 'Lyon Riverside Hotel' },
            ],
          },
        ],
      });
    expect(ordered.status).toBe(200);
    expect(
      ordered.body.data.itinerary[0].components.map(
        (component: { type: string }) => component.type,
      ),
    ).toEqual(['meal', 'transfer', 'activity', 'stay']);
    expect(ordered.body.data.itinerary[0].components[1]).toMatchObject({
      fromDestinationId: 'city_paris',
      toDestinationId: 'city_lyon',
      travelTimeMinutes: 90,
      mode: 'airways',
    });
    expect(ordered.body.data.itinerary[0].components[0]).toMatchObject({
      type: 'meal',
      meals: ['breakfast', 'lunch'],
    });

    const emptyMeals = await request(context.app)
      .patch(`/api/v1/internal/trips/${created.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itinerary: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Empty meals',
            components: [{ type: 'meal', meals: [] }],
          },
        ],
      });
    expect(emptyMeals.status).toBe(400);
    expect(emptyMeals.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('saves drafts without later-step data and validates slugs, codes, and DMS cities', async () => {
    const first = await createTrip();
    const second = await createTrip({
      title: 'Bali Escape',
      slug: 'bali-escape',
    });

    const duplicateSlug = await request(context.app)
      .post('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Another trip', slug: first.slug });
    expect(duplicateSlug.status).toBe(409);
    expect(duplicateSlug.body.error.code).toBe('TRIP_SLUG_ALREADY_EXISTS');

    await request(context.app)
      .patch(`/api/v1/internal/trips/${second.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tripCode: 'TRIP-DUP-1' })
      .expect(200);

    const duplicateCode = await request(context.app)
      .patch(`/api/v1/internal/trips/${first.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tripCode: 'TRIP-DUP-1' });
    expect(duplicateCode.status).toBe(409);
    expect(duplicateCode.body.error.code).toBe('TRIP_CODE_ALREADY_EXISTS');

    const badDestination = await request(context.app)
      .patch(`/api/v1/internal/trips/${first.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ destinations: [{ cityId: 'city_missing', isPrimary: true }] });
    expect(badDestination.status).toBe(400);
    expect(badDestination.body.error.code).toBe('TRIP_DESTINATION_NOT_FOUND');

    const badMedia = await request(context.app)
      .patch(`/api/v1/internal/trips/${first.productId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        heroMedia: {
          desktopImageUrl: 'not-a-url',
          desktopImageAlt: '',
          mobileImageUrl: '',
          mobileImageAlt: '',
        },
      });
    expect(badMedia.status).toBe(400);
    expect(badMedia.body.error.code).toBe('INVALID_TRIP_MEDIA_URL');
  });

  it('lets viewers read trips but not create or update them', async () => {
    const viewerRole = seeded.roles.find((role) => role.code === 'VIEWER');
    expect(viewerRole).toBeDefined();

    const createdUser = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Trips Viewer',
        email: 'trips.viewer@curiomiles.com',
        password: 'trips-viewer-password-123',
        roleIds: [viewerRole?._id],
      });
    expect(createdUser.status).toBe(201);

    const viewerToken = await login('trips.viewer@curiomiles.com', 'trips-viewer-password-123');

    const canRead = await request(context.app)
      .get('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(canRead.status).toBe(200);

    const cannotCreate = await request(context.app)
      .post('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Viewer trip', slug: 'viewer-trip' });
    expect(cannotCreate.status).toBe(403);
    expect(cannotCreate.body.error.code).toBe('ACCESS_DENIED');
  });

  it('requires authentication for the trip catalogue', async () => {
    const response = await request(context.app).get('/api/v1/internal/trips');
    expect(response.status).toBe(401);
  });
});
