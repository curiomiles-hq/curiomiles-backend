import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Types } from 'mongoose';
import supertest from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Activity } from '../../src/domain/entities/activity.entity.js';
import { Department } from '../../src/domain/entities/department.entity.js';
import { Destination } from '../../src/domain/entities/destination.entity.js';
import { Designation } from '../../src/domain/entities/designation.entity.js';
import { PermissionRule } from '../../src/domain/entities/permission-rule.entity.js';
import { Stay } from '../../src/domain/entities/stay.entity.js';
import { DEFAULT_VIBE_TITLE, type ProductInput } from '../../src/domain/entities/product.entity.js';
import type { SupplyOption } from '../../src/domain/entities/supply-option.entity.js';
import { User } from '../../src/domain/entities/user.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { ActivityModel } from '../../src/infrastructure/database/mongoose/models/activity.model.js';
import { DepartmentModel } from '../../src/infrastructure/database/mongoose/models/department.model.js';
import { DesignationModel } from '../../src/infrastructure/database/mongoose/models/designation.model.js';
import { DestinationModel } from '../../src/infrastructure/database/mongoose/models/destination.model.js';
import { MediaAssetModel } from '../../src/infrastructure/database/mongoose/models/media-asset.model.js';
import { PermissionRuleModel } from '../../src/infrastructure/database/mongoose/models/permission-rule.model.js';
import {
  ProductAudienceModel,
  ProductThemeModel,
} from '../../src/infrastructure/database/mongoose/models/product-option.model.js';
import { ProductModel } from '../../src/infrastructure/database/mongoose/models/product.model.js';
import { StayModel } from '../../src/infrastructure/database/mongoose/models/stay.model.js';
import { SupplyOptionModel } from '../../src/infrastructure/database/mongoose/models/supply-option.model.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { MongooseActivityRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseDepartmentRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongooseDestinationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { MongoosePermissionRuleRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseStayRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { MongooseSupplyOptionRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseUserRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { seedSupplyOptions, supplyOptionKey } from '../../src/main/supply-option-seed.js';
import { authedRequest, createTestAccessToken } from '../support/http.js';

interface OptionDTO {
  id: string;
  name: string;
  sortOrder: number;
}

describe('Products HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let accessToken = '';
  let noAccessToken = '';
  let productUserId = '';
  let options: Map<string, SupplyOption>;
  let optionRepository: MongooseSupplyOptionRepository;
  let destinationOneId = '';
  let destinationTwoId = '';
  let stayId = '';
  let eventActivityId = '';
  let basePayload: ProductInput;
  let publishingImageOne = '';
  let publishingImageTwo = '';
  let publishingVideo = '';
  let publishingMediaSeeded = false;
  const request = authedRequest(() => accessToken);

  function optionId(category: Parameters<typeof supplyOptionKey>[0], name: string): string {
    return options.get(supplyOptionKey(category, name))!.id;
  }

  async function loadDefaults() {
    const [audienceResponse, themeResponse] = await Promise.all([
      request(app).get('/api/v1/products/audiences'),
      request(app).get('/api/v1/products/themes'),
    ]);
    expect(audienceResponse.status).toBe(200);
    expect(themeResponse.status).toBe(200);
    return {
      audiences: audienceResponse.body.data as OptionDTO[],
      themes: themeResponse.body.data as OptionDTO[],
    };
  }

  async function createProduct(overrides: Record<string, unknown> = {}) {
    const response = await request(app)
      .post('/api/v1/products')
      .send({ ...basePayload, ...overrides });
    expect(response.status).toBe(201);
    return response.body.data as Record<string, unknown>;
  }

  function emptyTier() {
    return { items: [] };
  }

  function baseItinerary(overrides: Record<string, unknown> = {}) {
    return {
      startEndType: 'starts_day_1',
      days: [
        {
          kind: 'day',
          dayNumber: 1,
          title: 'Arrival in Kasauli',
          overnightDestinationId: destinationOneId,
          description: 'Settle in and explore the ridge.',
          tiers: {
            budget: emptyTier(),
            standard: emptyTier(),
            premium: emptyTier(),
          },
        },
      ],
      ...overrides,
    };
  }

  async function seedEventActivity(): Promise<string> {
    const repository = new MongooseActivityRepository();
    const activity = await repository.save(
      Activity.create({
        name: 'Kasauli Heritage Walk',
        destination: 'Himachal',
        categoryId: optionId('activity_category', 'Sightseeing'),
        startLocation: 'Mall Road, Kasauli',
        endLocation: 'Gilbert Trail, Kasauli',
        durationMinutes: 240,
        description: '',
        photos: [],
      }),
    );
    return activity.id;
  }

  let mediaSequence = 0;
  async function seedMediaAsset(
    mediaType: 'image' | 'video',
    overrides: Record<string, unknown> = {},
  ): Promise<string> {
    mediaSequence += 1;
    const isVideo = mediaType === 'video';
    const extension = isVideo ? 'mp4' : 'png';
    const created = await MediaAssetModel.create({
      folderId: 'folder-test',
      fileName: `asset-${mediaSequence}.${extension}`,
      key: `website-database-store/media-service/folder-test/asset-${mediaSequence}-${new Types.ObjectId().toHexString()}.${extension}`,
      url: `https://cdn.example.com/media/asset-${mediaSequence}.${extension}`,
      mimeType: isVideo ? 'video/mp4' : 'image/png',
      mediaType,
      sizeBytes: 2048,
      width: 1200,
      height: 800,
      durationSeconds: isVideo ? 12.5 : null,
      title: isVideo ? `Cover video ${mediaSequence}` : `Product image ${mediaSequence}`,
      alt: 'Media alt text',
      tags: [],
      source: 'internal',
      createdBy: productUserId,
      ...overrides,
    });
    return created._id.toString();
  }

  async function ensurePublishingMediaFixtures(): Promise<void> {
    if (publishingMediaSeeded) return;
    publishingMediaSeeded = true;
    const create = async (mediaType: 'image' | 'video', slug: string) => {
      const isVideo = mediaType === 'video';
      const extension = isVideo ? 'mp4' : 'png';
      const id = new Types.ObjectId();
      await MediaAssetModel.create({
        _id: id,
        folderId: 'folder-publishing',
        fileName: `${slug}.${extension}`,
        key: `website-database-store/media-service/folder-publishing/${slug}-${id.toHexString()}.${extension}`,
        url: `https://cdn.example.com/publishing/${slug}.${extension}`,
        mimeType: isVideo ? 'video/mp4' : 'image/png',
        mediaType,
        sizeBytes: 2048,
        width: 1600,
        height: 900,
        durationSeconds: isVideo ? 10 : null,
        title: isVideo ? 'Publishing cover video' : `Publishing ${slug}`,
        alt: 'Publishing fixture',
        tags: [],
        source: 'internal',
        createdBy: productUserId,
      });
      return id.toHexString();
    };
    publishingImageOne = await create('image', 'publish-image-1');
    publishingImageTwo = await create('image', 'publish-image-2');
    publishingVideo = await create('video', 'publish-video');
  }

  function completeContentPayload(overrides: Record<string, unknown> = {}) {
    return {
      inclusions: {
        sameForAll: true,
        tiers: { budget: { items: ['Breakfast'] } },
      },
      exclusions: {
        sameForAll: true,
        tiers: { budget: { items: ['Flights'] } },
      },
      faqs: {
        sameForAll: true,
        tiers: { budget: [{ question: 'Is breakfast included?', answer: 'Yes.' }] },
      },
      ...overrides,
    };
  }

  async function completePublishingContent(id: string): Promise<void> {
    await ensurePublishingMediaFixtures();
    const content = await request(app)
      .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
      .send(completeContentPayload());
    expect(content.status).toBe(200);
    const media = await request(app)
      .put(`/api/v1/products/${id}/media`)
      .send({
        desktop: {
          items: [publishingImageOne],
          cover: { type: 'single_image', mediaIds: [publishingImageOne] },
        },
        mobile: {
          items: [publishingImageTwo],
          cover: { type: 'video', mediaIds: [publishingVideo] },
        },
      });
    expect(media.status).toBe(200);
  }

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: mongo.getUri(),
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'test-secret-at-least-16-chars',
      JWT_EXPIRES_IN: '1h',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await Promise.all([
      DepartmentModel.init(),
      DesignationModel.init(),
      DestinationModel.init(),
      MediaAssetModel.init(),
      PermissionRuleModel.init(),
      ProductModel.init(),
      ProductAudienceModel.init(),
      ProductThemeModel.init(),
      ActivityModel.init(),
      StayModel.init(),
      SupplyOptionModel.init(),
      UserModel.init(),
    ]);

    optionRepository = new MongooseSupplyOptionRepository();
    options = await seedSupplyOptions(optionRepository);

    const destinationRepository = new MongooseDestinationRepository();
    const seedDestination = async (name: string) =>
      (
        await destinationRepository.save(
          Destination.create(
            {
              name,
              categoryId: 'category-test',
              countryCode: 'IN',
              latitude: 30.9,
              longitude: 77.1,
            },
            'test-actor',
          ),
        )
      ).id;
    destinationOneId = await seedDestination('Kasauli');
    destinationTwoId = await seedDestination('Mall Road');

    const stayRepository = new MongooseStayRepository();
    const seededStay = await stayRepository.save(
      Stay.create({
        name: 'Kasauli Pine Lodge',
        destinationId: destinationOneId,
        destination: 'Kasauli',
        locationId: destinationTwoId,
        location: 'Mall Road',
        typeId: optionId('stay_type', 'Hotel'),
        hotelCategoryId: optionId('hotel_category', 'Premium'),
        starRating: 4,
        roomOptionIds: [optionId('room_option', 'Double Sharing')],
        mapPinUrl: '',
        amenityIds: [optionId('amenity', 'Wifi')],
        photos: [],
        status: 'Active',
        vendorPocName: 'Vikram Rawat',
        vendorPocCountryCode: '+91',
        vendorPocNumber: '9876543210',
      }),
    );
    stayId = seededStay.id;

    const departmentRepository = new MongooseDepartmentRepository();
    const designationRepository = new MongooseDesignationRepository();
    const ruleRepository = new MongoosePermissionRuleRepository();
    const userRepository = new MongooseUserRepository();

    const productDepartment = await departmentRepository.save(
      Department.create({ name: 'Product Team' }),
    );
    const designation = await designationRepository.save(
      Designation.create({ name: 'Product Editor' }),
    );
    await ruleRepository.save(
      PermissionRule.create({
        targetType: 'department',
        targetId: productDepartment.id,
        permissions: ['product.manage'],
      }),
    );
    const productUser = await userRepository.save(
      User.create({
        firstName: 'Product',
        lastName: 'Editor',
        phoneCountryCode: '+91',
        phoneNumber: '9816044220',
        email: 'product.editor@curiomiles.com',
        departmentId: productDepartment.id,
        designationId: designation.id,
      }),
    );
    productUserId = productUser.id;
    accessToken = await createTestAccessToken(env, productUser.id);

    const plainDepartment = await departmentRepository.save(
      Department.create({ name: 'No Product Access' }),
    );
    const plainUser = await userRepository.save(
      User.create({
        firstName: 'Plain',
        lastName: 'User',
        phoneCountryCode: '+91',
        phoneNumber: '9816044221',
        email: 'plain.product@curiomiles.com',
        departmentId: plainDepartment.id,
        designationId: designation.id,
      }),
    );
    noAccessToken = await createTestAccessToken(env, plainUser.id);

    basePayload = {
      title: 'Kasauli Weekend Escape',
      slug: 'kasauli-weekend-escape',
      operatedBy: 'in_house',
      visibility: 'public',
      productCode: 'CM-KASAULI-01',
      productType: 'community',
      destinationIds: [destinationOneId, destinationTwoId],
      primaryDestinationId: destinationOneId,
      startPoint: 'Delhi',
      endPoint: 'Delhi',
      minAge: 18,
      maxAge: 60,
      minGroupSize: 2,
      maxGroupSize: 12,
      womenOnly: false,
      eventActivityId: null,
      audienceIds: [],
      themeIds: [],
      metaTitle: 'Kasauli Weekend Escape',
      metaDescription: 'A weekend in the hills.',
      activityRatings: [{ categoryId: optionId('activity_category', 'Sightseeing'), stars: 5 }],
    };

    app = createApp({ env, logger: createLogger(env), container: buildContainer(env) });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      ProductModel.deleteMany({}),
      ProductAudienceModel.deleteMany({}),
      ProductThemeModel.deleteMany({}),
      ActivityModel.deleteMany({}),
    ]);
    eventActivityId = await seedEventActivity();
  });

  it('seeds audience and theme defaults and lets users add more options (BR-029)', async () => {
    const { audiences, themes } = await loadDefaults();
    expect(audiences.map((item) => item.name)).toEqual(['Solo', 'Friends', 'Family', 'Couple']);
    expect(themes.map((item) => item.name)).toEqual([
      'Weekend Getaways',
      'Adventure',
      'Luxury',
      'Culture',
      'Festivals',
      'Wellness',
      'Romantic Escapes',
    ]);

    const secondLoad = await loadDefaults();
    expect(secondLoad.audiences).toHaveLength(4);
    expect(secondLoad.themes).toHaveLength(7);

    const createdAudience = await request(app)
      .post('/api/v1/products/audiences')
      .send({ name: '  Solo Women  ' });
    expect(createdAudience.status).toBe(201);
    expect(createdAudience.body.data).toMatchObject({ name: 'Solo Women', sortOrder: 4 });

    const duplicateAudience = await request(app)
      .post('/api/v1/products/audiences')
      .send({ name: 'solo women' });
    expect(duplicateAudience.status).toBe(409);
    expect(duplicateAudience.body).toMatchObject({
      error: { code: 'PRODUCT_AUDIENCE_NAME_TAKEN' },
    });

    const createdTheme = await request(app)
      .post('/api/v1/products/themes')
      .send({ name: 'Food Trails' });
    expect(createdTheme.status).toBe(201);
    expect(createdTheme.body.data).toMatchObject({ name: 'Food Trails', sortOrder: 7 });

    const duplicateTheme = await request(app)
      .post('/api/v1/products/themes')
      .send({ name: 'FOOD TRAILS' });
    expect(duplicateTheme.status).toBe(409);
    expect(duplicateTheme.body).toMatchObject({ error: { code: 'PRODUCT_THEME_NAME_TAKEN' } });

    const invalidName = await request(app).post('/api/v1/products/themes').send({ name: '   ' });
    expect(invalidName.status).toBe(400);
    expect(invalidName.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const refreshed = await loadDefaults();
    expect(refreshed.audiences.map((item) => item.name)).toContain('Solo Women');
    expect(refreshed.themes.map((item) => item.name)).toContain('Food Trails');
  });

  it('creates, resolves, and fetches a community product with defaults (BR-028)', async () => {
    const { audiences, themes } = await loadDefaults();
    const solo = audiences.find((item) => item.name === 'Solo')!;
    const couple = audiences.find((item) => item.name === 'Couple')!;
    const adventure = themes.find((item) => item.name === 'Adventure')!;

    const created = await createProduct({
      eventActivityId,
      audienceIds: [solo.id, couple.id],
      themeIds: [adventure.id],
    });

    expect(created.id).toMatch(/^[a-f\d]{24}$/);
    expect(created).toMatchObject({
      title: 'Kasauli Weekend Escape',
      slug: 'kasauli-weekend-escape',
      tripUrl: 'https://curiomiles.com/trip/kasauli-weekend-escape',
      operatedBy: 'in_house',
      dmcName: '',
      productLink: '',
      visibility: 'public',
      lifecycle: 'draft',
      productCode: 'CM-KASAULI-01',
      productType: 'community',
      departureMode: 'fixed_dates',
      primaryDestinationId: destinationOneId,
      startPoint: 'Delhi',
      endPoint: 'Delhi',
      minAge: 18,
      maxAge: 60,
      minGroupSize: 2,
      maxGroupSize: 12,
      womenOnly: false,
      eventActivityId,
      eventActivityName: 'Kasauli Heritage Walk',
      metaTitle: 'Kasauli Weekend Escape',
      metaDescription: 'A weekend in the hills.',
      vibeTitle: DEFAULT_VIBE_TITLE,
      packages: [],
      itinerary: null,
      inclusionExclusionFaq: null,
      media: null,
      createdBy: productUserId,
      updatedBy: productUserId,
      publishedBy: null,
      publishedAt: null,
    });
    expect(created.destinations).toEqual([
      { id: destinationOneId, name: 'Kasauli', isPrimary: true },
      { id: destinationTwoId, name: 'Mall Road', isPrimary: false },
    ]);
    expect(created.audiences).toEqual([
      { id: solo.id, name: 'Solo' },
      { id: couple.id, name: 'Couple' },
    ]);
    expect(created.themes).toEqual([{ id: adventure.id, name: 'Adventure' }]);
    expect(created.activityRatings).toEqual([
      {
        categoryId: optionId('activity_category', 'Sightseeing'),
        categoryName: 'Sightseeing',
        stars: 5,
      },
    ]);

    const fetched = await request(app).get(`/api/v1/products/${created.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data).toEqual(created);
  });

  it('derives departure mode and validates DMC details and non-preselected choices (BR-028)', async () => {
    const dmcProduct = await createProduct({
      title: 'Private Desert Trail',
      slug: '',
      productCode: 'CM-CUSTOM-01',
      productType: 'customised',
      operatedBy: 'dmc',
      dmcName: 'Desert DMC',
      productLink: 'https://desert.example.com/trip',
      visibility: 'internal',
      destinationIds: [destinationTwoId],
      primaryDestinationId: destinationTwoId,
    });

    expect(dmcProduct).toMatchObject({
      slug: 'private-desert-trail',
      operatedBy: 'dmc',
      dmcName: 'Desert DMC',
      productLink: 'https://desert.example.com/trip',
      visibility: 'internal',
      productType: 'customised',
      departureMode: 'on_request',
      lifecycle: 'draft',
    });

    const cases: Array<[Record<string, unknown>, string]> = [
      [{ operatedBy: undefined }, 'VALIDATION_ERROR'],
      [{ productType: undefined }, 'VALIDATION_ERROR'],
      [{ visibility: undefined }, 'VALIDATION_ERROR'],
      [{ vibeTitle: '' }, 'VALIDATION_ERROR'],
      [{ vibeTitle: 'x'.repeat(161) }, 'VALIDATION_ERROR'],
      [
        { operatedBy: 'dmc', dmcName: '', productLink: 'https://dmc.example.com' },
        'PRODUCT_DMC_NAME_INVALID',
      ],
      [{ operatedBy: 'dmc', dmcName: 'DMC', productLink: '' }, 'PRODUCT_DMC_LINK_INVALID'],
      [{ destinationIds: [] }, 'VALIDATION_ERROR'],
      [{ primaryDestinationId: '' }, 'PRODUCT_PRIMARY_DESTINATION_REQUIRED'],
      [{ primaryDestinationId: 'not-selected' }, 'PRODUCT_PRIMARY_DESTINATION_INVALID'],
      [
        { destinationIds: [destinationOneId, 'missing-destination'] },
        'PRODUCT_DESTINATION_INVALID',
      ],
      [{ minAge: 60, maxAge: 18 }, 'PRODUCT_AGE_RANGE_INVALID'],
      [{ minGroupSize: 12, maxGroupSize: 2 }, 'PRODUCT_GROUP_SIZE_INVALID'],
      [{ eventActivityId: 'missing-event' }, 'PRODUCT_EVENT_ACTIVITY_INVALID'],
      [{ audienceIds: ['missing-audience'] }, 'PRODUCT_AUDIENCE_INVALID'],
      [{ themeIds: ['missing-theme'] }, 'PRODUCT_THEME_INVALID'],
      [
        { activityRatings: [{ categoryId: optionId('transport_kind', 'Car'), stars: 4 }] },
        'PRODUCT_ACTIVITY_CATEGORY_INVALID',
      ],
      [
        { activityRatings: [{ categoryId: 'missing-category', stars: 4 }] },
        'PRODUCT_ACTIVITY_CATEGORY_INVALID',
      ],
      [
        { activityRatings: [{ categoryId: optionId('activity_category', 'Culture'), stars: 6 }] },
        'VALIDATION_ERROR',
      ],
    ];
    for (const [overrides, code] of cases) {
      const response = await request(app)
        .post('/api/v1/products')
        .send({ ...basePayload, ...overrides });
      expect(response.status, `${code}: ${JSON.stringify(response.body)}`).toBe(400);
      expect(response.body).toMatchObject({ error: { code } });
    }
  });

  it('enforces unique slug and product code across products (BR-028)', async () => {
    await createProduct();

    const duplicateSlug = await request(app)
      .post('/api/v1/products')
      .send({ ...basePayload, productCode: 'CM-OTHER-01' });
    expect(duplicateSlug.status).toBe(409);
    expect(duplicateSlug.body).toMatchObject({ error: { code: 'PRODUCT_SLUG_TAKEN' } });

    const duplicateCode = await request(app)
      .post('/api/v1/products')
      .send({
        ...basePayload,
        title: 'Other Trip',
        slug: 'other-trip',
        productCode: 'cm-kasauli-01',
      });
    expect(duplicateCode.status).toBe(409);
    expect(duplicateCode.body).toMatchObject({ error: { code: 'PRODUCT_CODE_TAKEN' } });
  });

  it('updates, publishes once, and keeps lifecycle read-only (BR-028)', async () => {
    const created = await createProduct();
    const id = created.id as string;

    const updatedResponse = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Updated Kasauli Escape',
        slug: 'updated-kasauli-escape',
        productCode: 'CM-KASAULI-02',
        productType: 'customised',
        operatedBy: 'dmc',
        dmcName: 'Hill DMC',
        productLink: 'https://hill.example.com/trip',
        visibility: 'internal',
        lifecycle: 'published',
        womenOnly: true,
        vibeTitle: 'Vibe of the Hills',
      });
    expect(updatedResponse.status).toBe(200);
    expect(updatedResponse.body.data).toMatchObject({
      id,
      title: 'Updated Kasauli Escape',
      slug: 'updated-kasauli-escape',
      tripUrl: 'https://curiomiles.com/trip/updated-kasauli-escape',
      productCode: 'CM-KASAULI-02',
      productType: 'customised',
      departureMode: 'on_request',
      operatedBy: 'dmc',
      dmcName: 'Hill DMC',
      productLink: 'https://hill.example.com/trip',
      visibility: 'internal',
      lifecycle: 'draft',
      womenOnly: true,
      vibeTitle: 'Vibe of the Hills',
    });

    const packagesResponse = await request(app)
      .put(`/api/v1/products/${id}/packages`)
      .send({
        packages: [{ tier: 'premium', displayName: ' Signature ' }, { tier: 'budget' }],
      });
    expect(packagesResponse.status).toBe(200);
    expect(packagesResponse.body.data.packages).toEqual([
      { tier: 'budget', displayName: 'Budget' },
      { tier: 'premium', displayName: 'Signature' },
    ]);

    const itineraryResponse = await request(app)
      .put(`/api/v1/products/${id}/itinerary`)
      .send(baseItinerary());
    expect(itineraryResponse.status).toBe(200);
    await completePublishingContent(id);

    const publishResponse = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishResponse.status).toBe(200);
    expect(publishResponse.body.data).toMatchObject({
      id,
      lifecycle: 'published',
      publishedBy: productUserId,
      packages: [
        { tier: 'budget', displayName: 'Budget' },
        { tier: 'premium', displayName: 'Signature' },
      ],
    });
    expect(publishResponse.body.data.publishedAt).toEqual(expect.any(String));

    const publishAgain = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishAgain.status).toBe(400);
    expect(publishAgain.body).toMatchObject({ error: { code: 'PRODUCT_LIFECYCLE_INVALID' } });

    const updatePublished = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Edited While Published',
        slug: 'edited-published',
        productCode: 'CM-KASAULI-02',
        lifecycle: 'draft',
      });
    expect(updatePublished.status).toBe(200);
    expect(updatePublished.body.data).toMatchObject({
      id,
      title: 'Edited While Published',
      lifecycle: 'published',
      publishedBy: productUserId,
      packages: [
        { tier: 'budget', displayName: 'Budget' },
        { tier: 'premium', displayName: 'Signature' },
      ],
    });
    expect(updatePublished.body.data.itinerary).toEqual(itineraryResponse.body.data.itinerary);

    const missing = await request(app).patch('/api/v1/products/does-not-exist').send(basePayload);
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });

    const missingGet = await request(app).get('/api/v1/products/does-not-exist');
    expect(missingGet.status).toBe(404);
    expect(missingGet.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });

    const missingPublish = await request(app).post('/api/v1/products/does-not-exist/publish');
    expect(missingPublish.status).toBe(404);
    expect(missingPublish.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  it('manages package tiers with canonical backend mapping and requires one on publish (BR-031)', async () => {
    const created = await createProduct();
    const id = created.id as string;
    expect(created.packages).toEqual([]);

    const publishWithoutPackages = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutPackages.status).toBe(400);
    expect(publishWithoutPackages.body).toMatchObject({
      error: { code: 'PRODUCT_PACKAGES_REQUIRED' },
    });

    const saved = await request(app)
      .put(`/api/v1/products/${id}/packages`)
      .send({
        packages: [{ tier: 'premium', displayName: ' Signature ' }, { tier: 'budget' }],
      });
    expect(saved.status).toBe(200);
    expect(saved.body.data.packages).toEqual([
      { tier: 'budget', displayName: 'Budget' },
      { tier: 'premium', displayName: 'Signature' },
    ]);

    const fetched = await request(app).get(`/api/v1/products/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.packages).toEqual(saved.body.data.packages);

    const patched = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Packaged Escape',
        slug: 'packaged-escape',
        productCode: 'CM-PACKAGED-01',
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.packages).toEqual(saved.body.data.packages);

    const createdWithPackages = await createProduct({
      title: 'Package Ready',
      slug: 'package-ready',
      productCode: 'CM-PACKAGE-READY',
      packages: [{ tier: 'standard', displayName: ' Comfort ' }],
    });
    expect(createdWithPackages.packages).toEqual([{ tier: 'standard', displayName: 'Comfort' }]);

    const cases: Array<[unknown, string, number]> = [
      [[{ tier: 'luxury' }], 'VALIDATION_ERROR', 400],
      [[{ tier: 'budget' }, { tier: 'budget' }], 'PRODUCT_PACKAGE_TIER_DUPLICATE', 400],
      [[{ tier: 'standard', displayName: '   ' }], 'PRODUCT_PACKAGE_NAME_INVALID', 400],
      [[{ tier: 'premium', displayName: 'x'.repeat(61) }], 'VALIDATION_ERROR', 400],
    ];
    for (const [packages, code, status] of cases) {
      const response = await request(app).put(`/api/v1/products/${id}/packages`).send({ packages });
      expect(response.status, `${code}: ${JSON.stringify(response.body)}`).toBe(status);
      expect(response.body).toMatchObject({ error: { code } });
    }

    const createdWithEmpty = await request(app)
      .post('/api/v1/products')
      .send({
        ...basePayload,
        title: 'No Tiers',
        slug: 'no-tiers',
        productCode: 'CM-NO-TIERS',
        packages: [],
      });
    expect(createdWithEmpty.status).toBe(201);
    expect(createdWithEmpty.body.data.packages).toEqual([]);

    const cleared = await request(app)
      .put(`/api/v1/products/${id}/packages`)
      .send({ packages: [] });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.packages).toEqual([]);
    const publishWithoutTiers = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutTiers.status).toBe(400);
    expect(publishWithoutTiers.body).toMatchObject({
      error: { code: 'PRODUCT_PACKAGES_REQUIRED' },
    });

    const missing = await request(app)
      .put('/api/v1/products/does-not-exist/packages')
      .send({ packages: [{ tier: 'budget' }] });
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  it('saves a shared day-wise itinerary with per-tier stays, transfers, activities, notes, and meals (BR-032)', async () => {
    const created = await createProduct();
    const id = created.id as string;
    expect(created.itinerary).toBeNull();

    const packagesSave = await request(app)
      .put(`/api/v1/products/${id}/packages`)
      .send({ packages: [{ tier: 'standard' }] });
    expect(packagesSave.status).toBe(200);
    const publishWithoutItinerary = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutItinerary.status).toBe(400);
    expect(publishWithoutItinerary.body).toMatchObject({
      error: { code: 'PRODUCT_ITINERARY_REQUIRED' },
    });

    const richItinerary = {
      startEndType: 'overnight_start_end_day',
      days: [
        {
          kind: 'start',
          title: 'Overnight Journey to the Hills',
          overnightDestinationId: destinationOneId,
          description: 'Board the evening coach.',
          tiers: { budget: emptyTier(), standard: emptyTier(), premium: emptyTier() },
        },
        {
          kind: 'day',
          dayNumber: 1,
          title: 'Arrival and Ridge Walk',
          overnightDestinationId: destinationOneId,
          description: 'Check in and explore the ridge.',
          tiers: {
            budget: {
              items: [
                {
                  type: 'transfer',
                  startDestinationId: destinationOneId,
                  startName: 'Delhi Airport',
                  endDestinationId: destinationTwoId,
                  endName: 'Kasauli Mall Road',
                  mode: 'roadways',
                },
                { type: 'stay', stayId },
                { type: 'activity', activityId: eventActivityId, leisure: true },
                { type: 'note', note: 'Carry a light jacket.' },
                { type: 'meals', meals: ['dinner', 'breakfast'] },
              ],
            },
            standard: {
              items: [
                { type: 'note', note: 'Standard tier note' },
                { type: 'meals', meals: ['lunch'] },
              ],
            },
            premium: {
              items: [
                { type: 'stay', stayId },
                {
                  type: 'transfer',
                  startDestinationId: destinationTwoId,
                  startName: 'Kasauli Mall Road',
                  endDestinationId: destinationOneId,
                  endName: 'Delhi Airport',
                  mode: 'airways',
                },
                { type: 'activity', activityId: eventActivityId },
                { type: 'meals', meals: ['dinner', 'breakfast', 'lunch'] },
              ],
            },
          },
        },
        {
          kind: 'day',
          dayNumber: 2,
          title: 'Sunrise Point and Departure',
          overnightDestinationId: destinationTwoId,
          description: 'Morning viewpoint visit.',
          tiers: { budget: emptyTier(), standard: emptyTier(), premium: emptyTier() },
        },
        {
          kind: 'end',
          title: 'End Day',
          overnightDestinationId: destinationTwoId,
          description: 'Head home.',
          tiers: { budget: emptyTier(), standard: emptyTier(), premium: emptyTier() },
        },
      ],
    };

    const saved = await request(app).put(`/api/v1/products/${id}/itinerary`).send(richItinerary);
    expect(saved.status).toBe(200);
    const itinerary = saved.body.data.itinerary;
    expect(itinerary.startEndType).toBe('overnight_start_end_day');
    expect(itinerary.days[1].overnightDestinationId).toBe(destinationOneId);
    expect(itinerary.days[1].overnightDestinationName).toBe('Kasauli');
    expect(itinerary.days[2].overnightDestinationName).toBe('Mall Road');
    expect(itinerary.days.map((day: { key: string; kind: string }) => [day.key, day.kind])).toEqual(
      [
        ['start-day', 'start'],
        ['day-1', 'day'],
        ['day-2', 'day'],
        ['end-day', 'end'],
      ],
    );
    expect(itinerary.days[1].tiers.budget).toEqual({
      items: [
        {
          type: 'transfer',
          startDestinationId: destinationOneId,
          startDestinationName: 'Kasauli',
          startName: 'Delhi Airport',
          endDestinationId: destinationTwoId,
          endDestinationName: 'Mall Road',
          endName: 'Kasauli Mall Road',
          mode: 'roadways',
        },
        {
          type: 'stay',
          stayId,
          name: 'Kasauli Pine Lodge',
          destination: 'Kasauli',
          location: 'Mall Road',
          starRating: 4,
          typeName: 'Hotel',
        },
        {
          type: 'activity',
          activityId: eventActivityId,
          leisure: true,
          name: 'Kasauli Heritage Walk',
          destination: 'Himachal',
          categoryName: 'Sightseeing',
          durationMinutes: 240,
        },
        { type: 'note', note: 'Carry a light jacket.' },
        { type: 'meals', meals: ['breakfast', 'dinner'] },
      ],
    });
    expect(itinerary.days[1].tiers.standard.items).toEqual([
      { type: 'note', note: 'Standard tier note' },
      { type: 'meals', meals: ['lunch'] },
    ]);
    expect(
      itinerary.days[1].tiers.premium.items.find((item: { type: string }) => item.type === 'meals')
        .meals,
    ).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(
      itinerary.days[1].tiers.premium.items.find(
        (item: { type: string }) => item.type === 'activity',
      ).leisure,
    ).toBe(false);
    expect(itinerary.days[1].tiers.budget.items).not.toEqual(
      itinerary.days[1].tiers.standard.items,
    );

    const fetched = await request(app).get(`/api/v1/products/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.itinerary).toEqual(itinerary);

    const patched = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Itinerary Preserved',
        slug: 'itinerary-preserved',
        productCode: 'CM-ITINERARY-01',
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.itinerary).toEqual(itinerary);

    const cases: Array<[Record<string, unknown>, string]> = [
      [
        { ...baseItinerary(), startEndType: 'overnight_start' },
        'PRODUCT_ITINERARY_STRUCTURE_INVALID',
      ],
      [{ ...baseItinerary(), days: [] }, 'PRODUCT_ITINERARY_DAYS_REQUIRED'],
      [
        {
          ...baseItinerary(),
          days: [
            {
              kind: 'day',
              dayNumber: 2,
              title: 'Out of order',
              tiers: { budget: emptyTier() },
            },
          ],
        },
        'PRODUCT_ITINERARY_DAY_ORDER_INVALID',
      ],
      [
        {
          ...baseItinerary(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad overnight destination',
              overnightDestinationId: 'missing-destination',
              tiers: { budget: emptyTier() },
            },
          ],
        },
        'PRODUCT_ITINERARY_OVERNIGHT_INVALID',
      ],
      [
        {
          ...baseItinerary(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad stay',
              tiers: { budget: { items: [{ type: 'stay', stayId: 'missing-stay' }] } },
            },
          ],
        },
        'PRODUCT_ITINERARY_STAY_INVALID',
      ],
      [
        {
          ...baseItinerary(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad activity',
              tiers: { budget: { items: [{ type: 'activity', activityId: 'missing-activity' }] } },
            },
          ],
        },
        'PRODUCT_ITINERARY_ACTIVITY_INVALID',
      ],
      [
        {
          ...baseItinerary(),
          days: [
            {
              kind: 'day',
              dayNumber: 1,
              title: 'Bad transfer',
              tiers: {
                budget: {
                  items: [
                    {
                      type: 'transfer',
                      startDestinationId: 'missing-destination',
                      startName: 'Start',
                      endDestinationId: destinationTwoId,
                      endName: 'End',
                      mode: 'roadways',
                    },
                  ],
                },
              },
            },
          ],
        },
        'PRODUCT_ITINERARY_TRANSFER_INVALID',
      ],
    ];
    for (const [payload, code] of cases) {
      const response = await request(app).put(`/api/v1/products/${id}/itinerary`).send(payload);
      expect(response.status, `${code}: ${JSON.stringify(response.body)}`).toBe(400);
      expect(response.body).toMatchObject({ error: { code } });
    }

    const schemaCases: Array<Record<string, unknown>> = [
      { ...baseItinerary(), startEndType: 'unknown' },
      {
        ...baseItinerary(),
        days: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Bad transfer mode',
            tiers: {
              budget: {
                items: [
                  {
                    type: 'transfer',
                    startDestinationId: destinationOneId,
                    startName: 'Start',
                    endDestinationId: destinationTwoId,
                    endName: 'End',
                    mode: 'teleport',
                  },
                ],
              },
            },
          },
        ],
      },
      {
        ...baseItinerary(),
        days: [
          {
            kind: 'day',
            dayNumber: 1,
            title: 'Bad meal',
            tiers: { budget: { items: [{ type: 'meals', meals: ['brunch'] }] } },
          },
        ],
      },
    ];
    for (const payload of schemaCases) {
      const response = await request(app).put(`/api/v1/products/${id}/itinerary`).send(payload);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    }

    const missing = await request(app)
      .put('/api/v1/products/does-not-exist/itinerary')
      .send(baseItinerary());
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });

    await completePublishingContent(id);
    const publish = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publish.status).toBe(200);
    expect(publish.body.data.lifecycle).toBe('published');
    expect(publish.body.data.itinerary).toEqual(itinerary);
  });

  it('manages tiered inclusions, exclusions, special notes, and FAQs with shared toggles (BR-033)', async () => {
    const created = await createProduct();
    const id = created.id as string;
    expect(created.inclusionExclusionFaq).toBeNull();

    const baseContent = {
      inclusions: {
        sameForAll: true,
        tiers: {
          budget: {
            items: ['Breakfast included', 'Airport transfer'],
            specialNotes: [
              { heading: 'Valid dates', summary: 'Inclusions apply on select departure dates.' },
            ],
          },
          standard: { items: [], specialNotes: [] },
          premium: { items: ['Ignored because shared'], specialNotes: [] },
        },
      },
      exclusions: {
        sameForAll: false,
        tiers: {
          budget: { items: ['Flights'], specialNotes: [] },
          standard: {
            items: ['Flights', 'Dinner'],
            specialNotes: [{ heading: 'Tipping', summary: 'Guide tips are not included.' }],
          },
          premium: { items: [], specialNotes: [] },
        },
      },
      faqs: {
        sameForAll: false,
        tiers: {
          budget: [{ question: 'Is breakfast included?', answer: 'Yes, daily breakfast.' }],
          standard: [],
          premium: [{ question: 'Airport pickup?', answer: 'Available on request.' }],
        },
      },
    };

    const saved = await request(app)
      .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
      .send(baseContent);
    expect(saved.status).toBe(200);
    const content = saved.body.data.inclusionExclusionFaq;
    expect(content.inclusions.sameForAll).toBe(true);
    expect(content.inclusions.tiers).toEqual({
      budget: {
        items: ['Breakfast included', 'Airport transfer'],
        specialNotes: [
          { heading: 'Valid dates', summary: 'Inclusions apply on select departure dates.' },
        ],
      },
      standard: {
        items: ['Breakfast included', 'Airport transfer'],
        specialNotes: [
          { heading: 'Valid dates', summary: 'Inclusions apply on select departure dates.' },
        ],
      },
      premium: {
        items: ['Breakfast included', 'Airport transfer'],
        specialNotes: [
          { heading: 'Valid dates', summary: 'Inclusions apply on select departure dates.' },
        ],
      },
    });
    expect(content.exclusions.sameForAll).toBe(false);
    expect(content.exclusions.tiers.budget.items).toEqual(['Flights']);
    expect(content.exclusions.tiers.standard).toEqual({
      items: ['Flights', 'Dinner'],
      specialNotes: [{ heading: 'Tipping', summary: 'Guide tips are not included.' }],
    });
    expect(content.exclusions.tiers.premium).toEqual({ items: [], specialNotes: [] });
    expect(content.faqs.sameForAll).toBe(false);
    expect(content.faqs.tiers.budget).toEqual([
      { question: 'Is breakfast included?', answer: 'Yes, daily breakfast.' },
    ]);
    expect(content.faqs.tiers.standard).toEqual([]);
    expect(content.faqs.tiers.premium).toEqual([
      { question: 'Airport pickup?', answer: 'Available on request.' },
    ]);

    const fetched = await request(app).get(`/api/v1/products/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.inclusionExclusionFaq).toEqual(content);

    const patched = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Content Preserved',
        slug: 'content-preserved',
        productCode: 'CM-CONTENT-01',
      });
    expect(patched.status).toBe(200);
    expect(patched.body.data.inclusionExclusionFaq).toEqual(content);

    const sharedFaqs = await request(app)
      .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
      .send({
        ...baseContent,
        faqs: {
          sameForAll: true,
          tiers: {
            budget: [{ question: 'Shared question?', answer: 'Shared answer.' }],
            standard: [{ question: 'Ignored?', answer: 'Ignored.' }],
            premium: [{ question: 'Ignored too?', answer: 'Ignored too.' }],
          },
        },
      });
    expect(sharedFaqs.status).toBe(200);
    expect(sharedFaqs.body.data.inclusionExclusionFaq.faqs).toEqual({
      sameForAll: true,
      tiers: {
        budget: [{ question: 'Shared question?', answer: 'Shared answer.' }],
        standard: [{ question: 'Shared question?', answer: 'Shared answer.' }],
        premium: [{ question: 'Shared question?', answer: 'Shared answer.' }],
      },
    });

    const invalidCases: Array<Record<string, unknown>> = [
      {
        ...baseContent,
        inclusions: {
          sameForAll: false,
          tiers: { budget: { items: [''] } },
        },
      },
      {
        ...baseContent,
        exclusions: {
          sameForAll: false,
          tiers: {
            budget: { specialNotes: [{ heading: '', summary: 'Missing heading' }] },
          },
        },
      },
      {
        ...baseContent,
        faqs: {
          sameForAll: false,
          tiers: { budget: [{ question: 'Missing answer?', answer: '' }] },
        },
      },
      {
        ...baseContent,
        inclusions: { sameForAll: 'yes' },
      },
    ];
    for (const payload of invalidCases) {
      const response = await request(app)
        .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
        .send(payload);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
    }

    const missing = await request(app)
      .put('/api/v1/products/does-not-exist/inclusion-exclusion-faq')
      .send(baseContent);
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  it('manages desktop and mobile media with single, carousel, and video covers (BR-034)', async () => {
    const created = await createProduct();
    const id = created.id as string;
    expect(created.media).toBeNull();

    const desktopA = await seedMediaAsset('image');
    const desktopB = await seedMediaAsset('image');
    const desktopC = await seedMediaAsset('image');
    const mobileA = await seedMediaAsset('image');
    const mobileB = await seedMediaAsset('image');
    const videoA = await seedMediaAsset('video');

    const carouselPayload = {
      desktop: {
        items: [desktopA, desktopB, desktopC],
        cover: { type: 'image_carousel', mediaIds: [desktopB, desktopA] },
      },
      mobile: {
        items: [mobileA, mobileB],
        cover: { type: 'single_image', mediaIds: [mobileA] },
      },
    };

    const saved = await request(app).put(`/api/v1/products/${id}/media`).send(carouselPayload);
    expect(saved.status).toBe(200);
    const media = saved.body.data.media;
    expect(media.desktop.items.map((item: { id: string }) => item.id)).toEqual([
      desktopA,
      desktopB,
      desktopC,
    ]);
    expect(media.desktop.items[0]).toMatchObject({
      id: desktopA,
      url: 'https://cdn.example.com/media/asset-1.png',
      mediaType: 'image',
      mimeType: 'image/png',
      title: 'Product image 1',
      alt: 'Media alt text',
      width: 1200,
      height: 800,
      durationSeconds: null,
    });
    expect(media.desktop.cover).toMatchObject({
      type: 'image_carousel',
      mediaIds: [desktopB, desktopA],
    });
    expect(
      media.desktop.cover.items.map((item: { id: string; mediaType: string }) => [
        item.id,
        item.mediaType,
      ]),
    ).toEqual([
      [desktopB, 'image'],
      [desktopA, 'image'],
    ]);
    expect(media.mobile.items.map((item: { id: string }) => item.id)).toEqual([mobileA, mobileB]);
    expect(media.mobile.cover).toMatchObject({
      type: 'single_image',
      mediaIds: [mobileA],
    });
    expect(media.mobile.cover.items[0]).toMatchObject({
      id: mobileA,
      mediaType: 'image',
      url: 'https://cdn.example.com/media/asset-4.png',
    });

    const fetched = await request(app).get(`/api/v1/products/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.media).toEqual(media);

    const preserved = await request(app)
      .patch(`/api/v1/products/${id}`)
      .send({
        ...basePayload,
        title: 'Media Preserved',
        slug: 'media-preserved',
        productCode: 'CM-MEDIA-01',
      });
    expect(preserved.status).toBe(200);
    expect(preserved.body.data.media).toEqual(media);

    const videoPayload = {
      ...carouselPayload,
      desktop: {
        items: [desktopA, desktopB],
        cover: { type: 'video', mediaIds: [videoA] },
      },
    };
    const savedVideo = await request(app).put(`/api/v1/products/${id}/media`).send(videoPayload);
    expect(savedVideo.status).toBe(200);
    expect(savedVideo.body.data.media.desktop.cover).toMatchObject({
      type: 'video',
      mediaIds: [videoA],
    });
    expect(savedVideo.body.data.media.desktop.cover.items).toEqual([
      {
        id: videoA,
        url: 'https://cdn.example.com/media/asset-6.mp4',
        mediaType: 'video',
        mimeType: 'video/mp4',
        title: 'Cover video 6',
        alt: 'Media alt text',
        width: 1200,
        height: 800,
        durationSeconds: 12.5,
      },
    ]);

    const createdWithMedia = await createProduct({
      title: 'Media Product',
      slug: 'media-product',
      productCode: 'CM-MEDIA-02',
      media: {
        desktop: {
          items: [desktopA],
          cover: { type: 'single_image', mediaIds: [desktopA] },
        },
        mobile: {
          items: [mobileA],
          cover: { type: 'video', mediaIds: [videoA] },
        },
      },
    });
    const createdMedia = createdWithMedia.media as {
      desktop: { cover: { type: string } };
      mobile: { cover: { type: string } };
    };
    expect(createdMedia.desktop.cover.type).toBe('single_image');
    expect(createdMedia.mobile.cover.type).toBe('video');

    const invalidCases: Array<[Record<string, unknown>, string]> = [
      [
        {
          desktop: { items: [desktopA], cover: null },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_COVER_REQUIRED',
      ],
      [
        {
          desktop: { items: [], cover: { type: 'single_image', mediaIds: [desktopA] } },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_ITEMS_REQUIRED',
      ],
      [
        {
          desktop: {
            items: [desktopA, desktopB],
            cover: { type: 'single_image', mediaIds: [desktopA, desktopB] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        {
          desktop: {
            items: [desktopA, desktopB],
            cover: { type: 'image_carousel', mediaIds: [desktopA] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        {
          desktop: {
            items: [desktopA],
            cover: { type: 'single_image', mediaIds: [desktopB] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_COVER_INVALID',
      ],
      [
        {
          desktop: {
            items: ['000000000000000000000000'],
            cover: { type: 'single_image', mediaIds: ['000000000000000000000000'] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_ITEM_INVALID',
      ],
      [
        {
          desktop: {
            items: [desktopA],
            cover: { type: 'video', mediaIds: [desktopB] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_VIDEO_COVER_INVALID',
      ],
      [
        {
          desktop: {
            items: [desktopA],
            cover: { type: 'video', mediaIds: ['000000000000000000000000'] },
          },
          mobile: carouselPayload.mobile,
        },
        'PRODUCT_MEDIA_VIDEO_COVER_INVALID',
      ],
    ];
    for (const [payload, code] of invalidCases) {
      const response = await request(app).put(`/api/v1/products/${id}/media`).send(payload);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code } });
    }

    const missing = await request(app)
      .put('/api/v1/products/does-not-exist/media')
      .send(carouselPayload);
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  it('evaluates publishing checks and supports save draft and publish (BR-035)', async () => {
    await ensurePublishingMediaFixtures();
    const created = await createProduct({
      title: 'Publishing Ready Escape',
      slug: 'publishing-ready-escape',
      productCode: 'CM-PUBLISH-01',
    });
    const id = created.id as string;

    const initialChecks = await request(app).get(`/api/v1/products/${id}/publishing-checks`);
    expect(initialChecks.status).toBe(200);
    expect(initialChecks.body.data).toMatchObject({
      ready: false,
      passed: 1,
      total: 10,
    });
    const initialByKey = new Map(
      (
        initialChecks.body.data.checks as Array<{
          key: string;
          passed: boolean;
          step: number;
          label: string;
          message: string;
        }>
      ).map((check) => [check.key, check]),
    );
    expect(initialByKey.get('product_details')).toMatchObject({
      label: 'Product Details',
      step: 1,
      passed: true,
    });
    expect(initialByKey.get('packages')).toMatchObject({
      step: 2,
      passed: false,
      message: 'Add at least one package tier.',
    });
    expect(initialByKey.get('itinerary')).toMatchObject({ step: 3, passed: false });
    expect(initialByKey.get('inclusions')).toMatchObject({
      step: 4,
      passed: false,
      message: 'Add at least one inclusion.',
    });
    expect(initialByKey.get('desktop_cover')).toMatchObject({
      step: 5,
      passed: false,
      message: 'Select a desktop cover.',
    });

    const draftSaved = await request(app).post(`/api/v1/products/${id}/save-draft`);
    expect(draftSaved.status).toBe(200);
    expect(draftSaved.body.data).toMatchObject({
      id,
      lifecycle: 'draft',
      updatedBy: productUserId,
    });

    const packages = await request(app)
      .put(`/api/v1/products/${id}/packages`)
      .send({ packages: [{ tier: 'standard' }] });
    expect(packages.status).toBe(200);
    const itinerary = await request(app)
      .put(`/api/v1/products/${id}/itinerary`)
      .send(baseItinerary());
    expect(itinerary.status).toBe(200);

    const publishWithoutInclusions = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutInclusions.status).toBe(400);
    expect(publishWithoutInclusions.body).toMatchObject({
      error: { code: 'PRODUCT_INCLUSIONS_REQUIRED' },
    });

    const noFaqs = await request(app)
      .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
      .send(
        completeContentPayload({
          faqs: { sameForAll: false, tiers: {} },
        }),
      );
    expect(noFaqs.status).toBe(200);
    const publishWithoutFaqs = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutFaqs.status).toBe(400);
    expect(publishWithoutFaqs.body).toMatchObject({
      error: { code: 'PRODUCT_FAQ_REQUIRED' },
    });

    const withContent = await request(app)
      .put(`/api/v1/products/${id}/inclusion-exclusion-faq`)
      .send(completeContentPayload());
    expect(withContent.status).toBe(200);
    const publishWithoutMedia = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publishWithoutMedia.status).toBe(400);
    expect(publishWithoutMedia.body).toMatchObject({
      error: { code: 'PRODUCT_MEDIA_ITEMS_REQUIRED' },
    });

    const media = await request(app)
      .put(`/api/v1/products/${id}/media`)
      .send({
        desktop: {
          items: [publishingImageOne],
          cover: { type: 'single_image', mediaIds: [publishingImageOne] },
        },
        mobile: {
          items: [publishingImageTwo],
          cover: { type: 'video', mediaIds: [publishingVideo] },
        },
      });
    expect(media.status).toBe(200);

    const readyChecks = await request(app).get(`/api/v1/products/${id}/publishing-checks`);
    expect(readyChecks.status).toBe(200);
    expect(readyChecks.body.data).toMatchObject({
      ready: true,
      passed: 10,
      total: 10,
    });
    const readyByKey = new Map(
      (readyChecks.body.data.checks as Array<{ key: string; message: string }>).map((check) => [
        check.key,
        check.message,
      ]),
    );
    expect(readyByKey.get('desktop_cover')).toBe('Desktop cover selected: single image cover.');
    expect(readyByKey.get('mobile_cover')).toBe('Mobile cover selected: video cover.');

    const publish = await request(app).post(`/api/v1/products/${id}/publish`);
    expect(publish.status).toBe(200);
    expect(publish.body.data).toMatchObject({
      id,
      lifecycle: 'published',
      publishedBy: productUserId,
    });

    const savePublishedDraft = await request(app).post(`/api/v1/products/${id}/save-draft`);
    expect(savePublishedDraft.status).toBe(400);
    expect(savePublishedDraft.body).toMatchObject({
      error: { code: 'PRODUCT_LIFECYCLE_INVALID' },
    });

    const missingChecks = await request(app).get(
      '/api/v1/products/does-not-exist/publishing-checks',
    );
    expect(missingChecks.status).toBe(404);
    expect(missingChecks.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
    const missingSaveDraft = await request(app).post('/api/v1/products/does-not-exist/save-draft');
    expect(missingSaveDraft.status).toBe(404);
    expect(missingSaveDraft.body).toMatchObject({ error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  it('lists products with search, filters, and pagination (BR-030)', async () => {
    const { audiences, themes } = await loadDefaults();
    const solo = audiences.find((item) => item.name === 'Solo')!;
    const family = audiences.find((item) => item.name === 'Family')!;
    const couple = audiences.find((item) => item.name === 'Couple')!;
    const adventure = themes.find((item) => item.name === 'Adventure')!;
    const luxury = themes.find((item) => item.name === 'Luxury')!;
    const culture = themes.find((item) => item.name === 'Culture')!;

    await createProduct({
      title: 'Kasauli Weekend Escape',
      slug: 'kasauli-weekend-escape',
      productCode: 'CM-001',
      audienceIds: [solo.id, family.id],
      themeIds: [adventure.id],
    });
    await createProduct({
      title: 'Munnar Luxury Retreat',
      slug: 'munnar-luxury-retreat',
      productCode: 'CM-002',
      productType: 'customised',
      operatedBy: 'partner',
      visibility: 'internal',
      destinationIds: [destinationTwoId],
      primaryDestinationId: destinationTwoId,
      audienceIds: [couple.id],
      themeIds: [luxury.id],
    });
    const third = await createProduct({
      title: 'Rishikesh Rafting',
      slug: 'rishikesh-rafting',
      productCode: 'CM-003',
      operatedBy: 'dmc',
      dmcName: 'River DMC',
      productLink: 'https://river.example.com/trip',
      visibility: 'internal',
      destinationIds: [destinationOneId],
      primaryDestinationId: destinationOneId,
      audienceIds: [family.id],
      themeIds: [adventure.id, culture.id],
    });
    const thirdPackages = await request(app)
      .put(`/api/v1/products/${third.id}/packages`)
      .send({ packages: [{ tier: 'standard' }] });
    expect(thirdPackages.status).toBe(200);
    const thirdItinerary = await request(app)
      .put(`/api/v1/products/${third.id}/itinerary`)
      .send(baseItinerary());
    expect(thirdItinerary.status).toBe(200);
    await completePublishingContent(third.id as string);
    const publish = await request(app).post(`/api/v1/products/${third.id}/publish`);
    expect(publish.status).toBe(200);

    const all = await request(app).get('/api/v1/products');
    expect(all.status).toBe(200);
    expect(all.body.meta).toEqual({ page: 1, limit: 12, total: 3, totalPages: 1 });
    expect(all.body.data).toHaveLength(3);

    const pageOne = await request(app).get('/api/v1/products').query({ page: 1, limit: 2 });
    expect(pageOne.status).toBe(200);
    expect(pageOne.body.data).toHaveLength(2);
    expect(pageOne.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    const pageTwo = await request(app).get('/api/v1/products').query({ page: 2, limit: 2 });
    expect(pageTwo.status).toBe(200);
    expect(pageTwo.body.data).toHaveLength(1);
    expect(pageTwo.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });

    const titles = (response: { body: { data: Array<{ title: string }> } }) =>
      response.body.data.map((item) => item.title).sort();

    const queries: Array<[Record<string, string>, string[]]> = [
      [{ q: 'kasauli' }, ['Kasauli Weekend Escape']],
      [{ q: 'cm-002' }, ['Munnar Luxury Retreat']],
      [{ lifecycle: 'published' }, ['Rishikesh Rafting']],
      [{ visibility: 'internal' }, ['Munnar Luxury Retreat', 'Rishikesh Rafting']],
      [{ operatedBy: 'dmc' }, ['Rishikesh Rafting']],
      [{ operatedBy: 'in_house' }, ['Kasauli Weekend Escape']],
      [{ productType: 'customised' }, ['Munnar Luxury Retreat']],
      [{ departureMode: 'fixed_dates' }, ['Kasauli Weekend Escape', 'Rishikesh Rafting']],
      [{ departureMode: 'on_request' }, ['Munnar Luxury Retreat']],
      [{ destinationId: destinationTwoId }, ['Kasauli Weekend Escape', 'Munnar Luxury Retreat']],
      [{ audienceId: family.id }, ['Kasauli Weekend Escape', 'Rishikesh Rafting']],
      [{ themeId: adventure.id }, ['Kasauli Weekend Escape', 'Rishikesh Rafting']],
      [{ themeId: luxury.id }, ['Munnar Luxury Retreat']],
      [{ productType: 'community', visibility: 'internal' }, ['Rishikesh Rafting']],
    ];
    for (const [query, expected] of queries) {
      const response = await request(app).get('/api/v1/products').query(query);
      expect(response.status, JSON.stringify(query)).toBe(200);
      expect(titles(response), JSON.stringify(query)).toEqual(expected);
    }

    const emptyPage = await request(app).get('/api/v1/products').query({ q: 'nothing-matches' });
    expect(emptyPage.status).toBe(200);
    expect(emptyPage.body.data).toEqual([]);
    expect(emptyPage.body.meta).toEqual({ page: 1, limit: 12, total: 0, totalPages: 0 });
  });

  it('requires product.manage permission on all product endpoints (BR-030)', async () => {
    const anonymous = await supertest(app).get('/api/v1/products');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body).toMatchObject({ error: { code: 'AUTHENTICATION_REQUIRED' } });

    const noAccess = await supertest(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccess.status).toBe(403);
    expect(noAccess.body).toMatchObject({ error: { code: 'PERMISSION_DENIED' } });

    const noAccessCreate = await supertest(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${noAccessToken}`)
      .send(basePayload);
    expect(noAccessCreate.status).toBe(403);

    const noAccessAudiences = await supertest(app)
      .get('/api/v1/products/audiences')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccessAudiences.status).toBe(403);

    const noAccessChecks = await supertest(app)
      .get('/api/v1/products/does-not-exist/publishing-checks')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccessChecks.status).toBe(403);

    const noAccessSaveDraft = await supertest(app)
      .post('/api/v1/products/does-not-exist/save-draft')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccessSaveDraft.status).toBe(403);
  });
});
