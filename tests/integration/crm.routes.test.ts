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
    });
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
