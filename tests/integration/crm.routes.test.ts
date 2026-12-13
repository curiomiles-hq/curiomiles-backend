import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CrmFreshLeadModel,
  CrmOpportunityModel,
} from '../../src/infrastructure/database/mongoose/models/crm.models.js';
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

const ADMIN_EMAIL = 'crm.admin@curiomiles.com';
const ADMIN_PASSWORD = 'crm-admin-password-123';

const leadPayload = {
  leadData: {
    leadInfo: {
      name: 'Aarav Mehta',
      phoneNumber: '+91 98765 43210',
      destination: 'Maldives',
      email: 'aarav.mehta@example.com',
    },
    leadSource: {
      leadSourceUrl: 'https://curiomiles.com/honeymoon/maldives',
      leadSourcePosition: 'Hero enquiry form',
    },
    leadUtmSource: {
      utmSource: 'google',
      utmMedium: 'cpc',
      utmCampaign: 'honeymoon-maldives-2027',
      utmTerm: 'maldives honeymoon package',
      utmId: 'utm_8f21',
      ad: 'Maldives Honeymoon',
      adId: 'ad_4012',
      adName: 'Overwater Villa Escape',
      campaignId: 'cmp_7710',
      campaignName: 'Maldives Honeymoon 2027',
      campaignType: 'search',
    },
  },
};

describe('CRM API', () => {
  let context: IntegrationContext;
  let seeded: SeededInternalRoles;
  let adminToken: string;

  beforeAll(async () => {
    context = await createIntegrationContext();
    await Promise.all([CrmFreshLeadModel.init(), CrmOpportunityModel.init()]);

    seeded = await seedDefaultInternalRoles();
    await ensureInternalAdmin({
      name: 'CRM Admin',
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
    await Promise.all([CrmFreshLeadModel.deleteMany({}), CrmOpportunityModel.deleteMany({})]);
  });

  async function login(email: string, password: string): Promise<string> {
    const response = await request(context.app)
      .post('/api/v1/internal/auth/login')
      .send({ email, password });

    expect(response.status).toBe(200);
    return response.body.data.accessToken as string;
  }

  async function createLead(payload: Record<string, unknown> = leadPayload) {
    const response = await request(context.app).post('/api/v1/crm/leads').send(payload);
    expect(response.status).toBe(201);
    return response.body.data;
  }

  it('accepts a nested lead payload and generates a UUID and creation time', async () => {
    const lead = await createLead();

    expect(lead.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(lead).toMatchObject({
      status: 'fresh',
      leadInfo: {
        name: 'Aarav Mehta',
        phoneNumber: '+91 98765 43210',
        destination: 'Maldives',
        email: 'aarav.mehta@example.com',
      },
      leadSource: {
        leadSourceUrl: 'https://curiomiles.com/honeymoon/maldives',
        leadSourcePosition: 'Hero enquiry form',
      },
      leadUtmSource: {
        utmSource: 'google',
        utmMedium: 'cpc',
        utmCampaign: 'honeymoon-maldives-2027',
      },
    });
    expect(Number.isNaN(Date.parse(lead.leadInfo.autoLeadCreationTime))).toBe(false);
  });

  it('rejects malformed lead payloads', async () => {
    const missingName = await request(context.app)
      .post('/api/v1/crm/leads')
      .send({
        leadData: {
          leadInfo: {
            phoneNumber: '+91 98765 43210',
            destination: 'Maldives',
            email: 'aarav.mehta@example.com',
          },
        },
      });

    expect(missingName.status).toBe(400);
    expect(missingName.body.error.code).toBe('VALIDATION_ERROR');

    const invalidEmail = await request(context.app)
      .post('/api/v1/crm/leads')
      .send({
        leadData: {
          leadInfo: {
            name: 'Aarav Mehta',
            email: 'not-an-email',
          },
        },
      });

    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists fresh leads for authenticated internal users', async () => {
    const created = await createLead();

    const list = await request(context.app)
      .get('/api/v1/internal/crm/leads?limit=10')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0]).toMatchObject({
      id: created.id,
      leadInfo: { name: 'Aarav Mehta' },
      leadSource: { leadSourcePosition: 'Hero enquiry form' },
      leadUtmSource: { campaignName: 'Maldives Honeymoon 2027' },
      status: 'fresh',
      isHot: false,
      assignedTo: null,
      age: { stage: 'fresh' },
    });
    expect(list.body.data[0].activities).toEqual([]);
    expect(list.body.data[0].notes).toEqual([]);
    expect(list.body.data[0].bookings).toEqual([]);
  });

  it('searches every lead, source, and UTM field', async () => {
    const first = await createLead();
    const second = await createLead({
      leadData: {
        leadInfo: {
          name: 'Meera Nair',
          phoneNumber: '+91 90000 22222',
          destination: 'Bali',
          email: 'meera.nair@example.com',
        },
        leadSource: {
          leadSourceUrl: 'https://instagram.com/p/bali-reel',
          leadSourcePosition: 'Instagram bio link',
        },
        leadUtmSource: {
          utmSource: 'instagram',
          utmMedium: 'social',
          utmCampaign: 'bali-retargeting',
          adName: 'Bali Jungle & Beach Reel',
          campaignType: 'social',
        },
      },
    });

    const byUuid = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ q: first.id })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(byUuid.status).toBe(200);
    expect(byUuid.body.meta.total).toBe(1);
    expect(byUuid.body.data[0].id).toBe(first.id);

    const bySourceAndUtm = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ q: 'jungle & beach' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bySourceAndUtm.status).toBe(200);
    expect(bySourceAndUtm.body.meta.total).toBe(1);
    expect(bySourceAndUtm.body.data[0].id).toBe(second.id);

    const bySourcePosition = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ q: 'hero enquiry form' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bySourcePosition.status).toBe(200);
    expect(bySourcePosition.body.meta.total).toBe(1);
    expect(bySourcePosition.body.data[0].id).toBe(first.id);
  });

  it('filters by stored UTM dropdown values and returns distinct UTM options', async () => {
    await createLead();
    const second = await createLead({
      leadData: {
        leadInfo: {
          name: 'Meera Nair',
          destination: 'Bali',
          email: 'meera.nair@example.com',
        },
        leadUtmSource: {
          utmSource: 'instagram',
          utmMedium: 'social',
          utmCampaign: 'bali-retargeting',
          adName: 'Bali Jungle & Beach Reel',
          campaignType: 'social',
        },
      },
    });

    const matching = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ utmSource: 'instagram', utmCampaign: 'bali-retargeting' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(matching.status).toBe(200);
    expect(matching.body.meta.total).toBe(1);
    expect(matching.body.data[0].id).toBe(second.id);

    const contradictory = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ utmSource: 'google', utmMedium: 'social' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(contradictory.status).toBe(200);
    expect(contradictory.body.meta.total).toBe(0);

    const options = await request(context.app)
      .get('/api/v1/internal/crm/leads/utm-options')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(options.status).toBe(200);
    expect(options.body.data.utmSource).toEqual(['google', 'instagram']);
    expect(options.body.data.utmMedium).toEqual(['cpc', 'social']);
    expect(options.body.data.utmCampaign).toEqual(['bali-retargeting', 'honeymoon-maldives-2027']);
    expect(options.body.data.campaignType).toEqual(['search', 'social']);
    expect(options.body.data.utmTerm).toEqual(['maldives honeymoon package']);
    expect(options.body.data.utmTerm).not.toContain('');
  });

  it('filters leads by creation date, status, hot flag, and assignee', async () => {
    const first = await createLead();
    const second = await createLead({
      leadData: {
        leadInfo: {
          name: 'Meera Nair',
          destination: 'Bali',
          email: 'meera.nair@example.com',
        },
      },
    });
    const profile = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = profile.body.data.user.id as string;

    await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${first.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isHot: true, assignedToId: adminId })
      .expect(200);
    await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${second.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'follow_up' })
      .expect(200);

    const statusFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ status: 'follow_up' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statusFilter.status).toBe(200);
    expect(statusFilter.body.meta.total).toBe(1);
    expect(statusFilter.body.data[0].id).toBe(second.id);

    const hotFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ isHot: 'true' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hotFilter.status).toBe(200);
    expect(hotFilter.body.meta.total).toBe(1);
    expect(hotFilter.body.data[0].id).toBe(first.id);

    const assignedFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ assignedTo: adminId })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(assignedFilter.status).toBe(200);
    expect(assignedFilter.body.meta.total).toBe(1);
    expect(assignedFilter.body.data[0].id).toBe(first.id);

    const unassignedFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ assignedTo: 'unassigned' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unassignedFilter.status).toBe(200);
    expect(unassignedFilter.body.meta.total).toBe(1);
    expect(unassignedFilter.body.data[0].id).toBe(second.id);

    const futureFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ from: '2999-01-01T00:00:00.000Z' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(futureFilter.status).toBe(200);
    expect(futureFilter.body.meta.total).toBe(0);

    const pastFilter = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ to: '2000-01-01T00:00:00.000Z' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pastFilter.status).toBe(200);
    expect(pastFilter.body.meta.total).toBe(0);
  });

  it('rejects an invalid lead date range', async () => {
    const response = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .query({ from: '2027-02-01T00:00:00.000Z', to: '2027-01-01T00:00:00.000Z' })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'to' })]),
    );
  });

  it('updates a lead, assigns a salesperson, and records activity, notes, and bookings', async () => {
    const lead = await createLead();
    const profile = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = profile.body.data.user.id as string;

    const updated = await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${lead.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        leadInfo: { phoneNumber: '+91 90000 11111', destination: 'Maldives' },
        leadSource: { leadSourcePosition: 'Partner referral' },
        leadUtmSource: { utmCampaign: 'maldives-anniversary' },
        status: 'follow_up',
        isHot: true,
        assignedToId: adminId,
        salesProfile: {
          budget: 350000,
          travellers: 2,
          requirements: 'Overwater villa, 6 nights.',
        },
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      status: 'follow_up',
      isHot: true,
      assignedTo: { userId: adminId },
      leadInfo: { phoneNumber: '+91 90000 11111' },
      leadSource: { leadSourcePosition: 'Partner referral' },
      leadUtmSource: { utmCampaign: 'maldives-anniversary' },
      salesProfile: { budget: 350000, travellers: 2 },
    });

    const activity = await request(context.app)
      .post(`/api/v1/internal/crm/leads/${lead.id}/activities`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ channel: 'call', summary: 'Called customer for trip dates.' });
    expect(activity.status).toBe(201);
    expect(activity.body.data.activities).toHaveLength(1);
    expect(activity.body.data.activities[0]).toMatchObject({
      channel: 'call',
      summary: 'Called customer for trip dates.',
      createdBy: { userId: adminId },
    });

    const note = await request(context.app)
      .post(`/api/v1/internal/crm/leads/${lead.id}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Customer prefers a morning flight.' });
    expect(note.status).toBe(201);
    expect(note.body.data.notes[0].text).toBe('Customer prefers a morning flight.');

    const trip = await request(context.app)
      .post('/api/v1/internal/trips')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Maldives Anniversary Escape',
        slug: 'maldives-anniversary-escape',
        tripCode: 'TRIP-MALD-ANNIV',
      });
    expect(trip.status).toBe(201);

    const booking = await request(context.app)
      .post(`/api/v1/internal/crm/leads/${lead.id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'trip',
        tripId: trip.body.data.productId,
        title: 'Maldives anniversary trip',
        destination: 'Maldives',
        travellers: 2,
        startDate: '2027-02-14',
        endDate: '2027-02-20',
        amount: 350000,
        primaryTraveller: {
          name: 'Aarav Mehta',
          email: 'aarav.mehta@example.com',
          mobileCountryCode: '+91',
          mobileNumber: '9876543210',
          whatsappNumber: '9876543210',
        },
        pricing: {
          lineId: 'line-double',
          label: 'Double sharing',
          costToUs: 5000,
          baseCost: 7000,
          slashedCost: 8000,
          cost: 6500,
        },
        discountPerPerson: 500,
        addOns: [
          {
            id: 'addon-1',
            service: 'visa',
            travellers: 2,
            costToUsPerPerson: 1000,
            sellingAmountPerPerson: 1500,
            discountPerPerson: 100,
            notes: 'Visa support',
          },
        ],
        deductibles: [
          {
            id: 'deductible-1',
            service: 'base_package',
            travellers: 2,
            sellingPricePerPerson: 2000,
            costToUsPerPerson: 1500,
            notes: 'Package adjustment',
          },
        ],
      });
    expect(booking.status).toBe(201);
    expect(booking.body.data.bookings[0]).toMatchObject({
      kind: 'trip',
      tripId: trip.body.data.productId,
      tripTitle: 'Maldives Anniversary Escape',
      tripCode: 'TRIP-MALD-ANNIV',
      title: 'Maldives anniversary trip',
      travellers: 2,
      discountPerPerson: 500,
      primaryTraveller: {
        name: 'Aarav Mehta',
        mobileCountryCode: '+91',
        whatsappNumber: '9876543210',
      },
      pricing: {
        label: 'Double sharing',
        costToUs: 5000,
        cost: 6500,
      },
    });
    expect(booking.body.data.bookings[0].addOns).toHaveLength(1);
    expect(booking.body.data.bookings[0].addOns[0]).toMatchObject({
      service: 'visa',
      travellers: 2,
      notes: 'Visa support',
    });
    expect(booking.body.data.bookings[0].deductibles).toHaveLength(1);
    expect(booking.body.data.bookings[0].deductibles[0]).toMatchObject({
      service: 'base_package',
      travellers: 2,
      notes: 'Package adjustment',
    });

    const serviceBooking = await request(context.app)
      .post(`/api/v1/internal/crm/leads/${lead.id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'service',
        title: 'Airport transfer',
        destination: 'Maldives',
        serviceType: 'transfer',
        serviceDate: '2027-02-14',
        amount: 12000,
      });
    expect(serviceBooking.status).toBe(201);
    expect(serviceBooking.body.data.bookings[1]).toMatchObject({
      kind: 'service',
      tripId: null,
      tripTitle: null,
      tripCode: null,
      title: 'Airport transfer',
      serviceType: 'transfer',
      primaryTraveller: null,
      pricing: null,
      discountPerPerson: null,
      addOns: [],
      deductibles: [],
    });

    const missingTrip = await request(context.app)
      .post(`/api/v1/internal/crm/leads/${lead.id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'trip',
        tripId: 'trip_missing',
        title: 'Missing trip booking',
      });
    expect(missingTrip.status).toBe(400);
    expect(missingTrip.body.error.code).toBe('BOOKING_TRIP_NOT_FOUND');

    const detail = await request(context.app)
      .get(`/api/v1/internal/crm/leads/${lead.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      id: lead.id,
      status: 'follow_up',
      isHot: true,
      assignedTo: { userId: adminId },
    });
    expect(detail.body.data.activities).toHaveLength(1);
    expect(detail.body.data.notes).toHaveLength(1);
    expect(detail.body.data.bookings).toHaveLength(2);

    const assignees = await request(context.app)
      .get('/api/v1/internal/crm/assignees')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(assignees.status).toBe(200);
    expect(assignees.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: adminId })]),
    );
  });

  it('requires an assignee before creating an opportunity against a lead', async () => {
    const lead = await createLead();

    const blocked = await request(context.app)
      .post('/api/v1/internal/crm/opportunities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ leadId: lead.id, name: 'Maldives opportunity' });

    expect(blocked.status).toBe(400);
    expect(blocked.body.error.code).toBe('LEAD_NOT_ASSIGNED');

    const profile = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = profile.body.data.user.id as string;

    await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${lead.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedToId: adminId })
      .expect(200);

    const created = await request(context.app)
      .post('/api/v1/internal/crm/opportunities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        leadId: lead.id,
        name: 'Maldives opportunity',
        contactName: 'Aarav Mehta',
        destination: 'Maldives',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.leadId).toBe(lead.id);
  });

  it('aggregates sales performance, destination contribution, and salesperson revenue', async () => {
    const maldivesLead = await createLead();
    const baliLead = await createLead({
      leadData: {
        leadInfo: {
          name: 'Meera Nair',
          destination: 'Bali',
          email: 'meera.nair@example.com',
        },
      },
    });
    const profile = await request(context.app)
      .get('/api/v1/internal/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = profile.body.data.user.id as string;

    await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${maldivesLead.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'won', assignedToId: adminId })
      .expect(200);
    await request(context.app)
      .patch(`/api/v1/internal/crm/leads/${baliLead.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedToId: adminId })
      .expect(200);

    await request(context.app)
      .post(`/api/v1/internal/crm/leads/${maldivesLead.id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'trip',
        title: 'Maldives Honeymoon',
        destination: 'Maldives',
        amount: 300000,
      })
      .expect(201);
    await request(context.app)
      .post(`/api/v1/internal/crm/leads/${baliLead.id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        kind: 'service',
        title: 'Bali Airport Transfer',
        destination: 'Bali',
        serviceType: 'transfer',
        amount: 150000,
      })
      .expect(201);

    const performance = await request(context.app)
      .get('/api/v1/internal/crm/sales-performance')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(performance.status).toBe(200);
    expect(performance.body.data.totals).toEqual({
      totalLeads: 2,
      assignedLeads: 2,
      wonLeads: 1,
      conversionRate: 50,
      totalBookings: 2,
      totalRevenue: 450000,
    });
    expect(performance.body.data.destinations).toEqual([
      { destination: 'Maldives', bookings: 1, revenue: 300000 },
      { destination: 'Bali', bookings: 1, revenue: 150000 },
    ]);
    expect(performance.body.data.salespeople).toEqual([
      {
        userId: adminId,
        name: 'CRM Admin',
        assignedLeads: 2,
        wonLeads: 1,
        conversionRate: 50,
        bookings: 2,
        revenue: 450000,
      },
    ]);
  });

  it('requires authentication for internal lead reads', async () => {
    const response = await request(context.app).get('/api/v1/internal/crm/leads');

    expect(response.status).toBe(401);
  });

  it('creates and lists opportunities', async () => {
    const created = await request(context.app)
      .post('/api/v1/internal/crm/opportunities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Maldives Honeymoon',
        contactName: 'Aarav Mehta',
        email: 'aarav.mehta@example.com',
        phoneNumber: '+91 98765 43210',
        destination: 'Maldives',
        estimatedValue: 450000,
        stage: 'qualified',
        notes: 'Six nights, overwater villa.',
      });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Maldives Honeymoon',
      contactName: 'Aarav Mehta',
      stage: 'qualified',
      estimatedValue: 450000,
    });
    expect(created.body.data.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

    const list = await request(context.app)
      .get('/api/v1/internal/crm/opportunities')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0].id).toBe(created.body.data.id);
  });

  it('lets viewers read CRM data but not create opportunities', async () => {
    const viewerRole = seeded.roles.find((role) => role.code === 'VIEWER');
    expect(viewerRole).toBeDefined();

    const createdUser = await request(context.app)
      .post('/api/v1/internal/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'CRM Viewer',
        email: 'crm.viewer@curiomiles.com',
        password: 'crm-viewer-password-123',
        roleIds: [viewerRole?._id],
      });
    expect(createdUser.status).toBe(201);

    const viewerToken = await login('crm.viewer@curiomiles.com', 'crm-viewer-password-123');

    const canRead = await request(context.app)
      .get('/api/v1/internal/crm/leads')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(canRead.status).toBe(200);

    const cannotCreate = await request(context.app)
      .post('/api/v1/internal/crm/opportunities')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Viewer opportunity' });
    expect(cannotCreate.status).toBe(403);
    expect(cannotCreate.body.error.code).toBe('ACCESS_DENIED');
  });
});
