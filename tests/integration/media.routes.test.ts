import type { Express } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import supertest from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  MediaDirectUploadPort,
  MediaDirectUploadTarget,
  MediaObjectInfo,
} from '../../src/application/ports/media-direct-upload.port.js';
import type {
  MediaStoragePort,
  MediaStorageUploadInput,
} from '../../src/application/ports/media-storage.port.js';
import { Department } from '../../src/domain/entities/department.entity.js';
import { Destination } from '../../src/domain/entities/destination.entity.js';
import { Designation } from '../../src/domain/entities/designation.entity.js';
import { PermissionRule } from '../../src/domain/entities/permission-rule.entity.js';
import { User } from '../../src/domain/entities/user.entity.js';
import { loadEnv } from '../../src/infrastructure/config/env.js';
import {
  connectToDatabase,
  disconnectFromDatabase,
} from '../../src/infrastructure/database/mongoose/connection.js';
import { DepartmentModel } from '../../src/infrastructure/database/mongoose/models/department.model.js';
import { DesignationModel } from '../../src/infrastructure/database/mongoose/models/designation.model.js';
import { DestinationModel } from '../../src/infrastructure/database/mongoose/models/destination.model.js';
import { MediaAssetModel } from '../../src/infrastructure/database/mongoose/models/media-asset.model.js';
import { MediaFolderModel } from '../../src/infrastructure/database/mongoose/models/media-folder.model.js';
import { PermissionRuleModel } from '../../src/infrastructure/database/mongoose/models/permission-rule.model.js';
import { UserModel } from '../../src/infrastructure/database/mongoose/models/user.model.js';
import { MongooseDepartmentRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDestinationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { MongooseDesignationRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongoosePermissionRuleRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseUserRepository } from '../../src/infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { createLogger } from '../../src/infrastructure/logging/logger.js';
import { createApp } from '../../src/main/app.js';
import { buildContainer } from '../../src/main/container.js';
import { authedRequest, createTestAccessToken } from '../support/http.js';

class FakeMediaStorage implements MediaStoragePort, MediaDirectUploadPort {
  readonly objects = new Map<string, { body: Uint8Array; contentType: string }>();
  readonly deleted: string[] = [];
  readonly uploadUrlRequests: Array<{
    key: string;
    contentType: string;
    expiresInSeconds: number;
  }> = [];

  async uploadObject(input: MediaStorageUploadInput): Promise<void> {
    this.objects.set(input.key, { body: input.body, contentType: input.contentType });
  }

  async deleteObjects(keys: string[]): Promise<void> {
    this.deleted.push(...keys);
    for (const key of keys) {
      this.objects.delete(key);
    }
  }

  publicUrl(key: string): string {
    return `https://media.test/${key}`;
  }

  async createUploadUrl(input: {
    key: string;
    contentType: string;
    expiresInSeconds: number;
  }): Promise<MediaDirectUploadTarget> {
    this.uploadUrlRequests.push(input);
    return {
      uploadUrl: `https://upload.test/${input.key}?signature=test`,
      method: 'PUT',
      headers: { 'Content-Type': input.contentType },
      expiresInSeconds: input.expiresInSeconds,
    };
  }

  async readObjectHead(key: string, maxBytes: number): Promise<Uint8Array | null> {
    const object = this.objects.get(key);
    if (!object) return null;
    return object.body.subarray(0, maxBytes);
  }

  async inspectObject(key: string): Promise<MediaObjectInfo | null> {
    const object = this.objects.get(key);
    if (!object) return null;
    return { contentType: object.contentType, sizeBytes: object.body.length };
  }

  simulateDirectUpload(key: string, body: Uint8Array, contentType: string): void {
    this.objects.set(key, { body, contentType });
  }
}

const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('curiomiles-test-image'),
]);
const JPEG_BYTES = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('curiomiles-jpeg-image'),
]);
const MP4_BYTES = Buffer.concat([
  Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
  ]),
  Buffer.from('curiomiles-test-video'),
]);

describe('Media gallery HTTP API', () => {
  let mongo: MongoMemoryServer | undefined;
  let app: Express;
  let env: ReturnType<typeof loadEnv>;
  let accessToken = '';
  let noAccessToken = '';
  let destinationId = '';
  const storage = new FakeMediaStorage();
  const request = authedRequest(() => accessToken);

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const uri = mongo.getUri();
    env = loadEnv({
      NODE_ENV: 'test',
      MONGODB_URL: uri,
      MONGODB_DB_NAME: 'curiomiles_test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'test-secret-at-least-16-chars',
      JWT_EXPIRES_IN: '1h',
      MEDIA_MAX_UPLOAD_MB: '1',
      MEDIA_MAX_VIDEO_UPLOAD_MB: '2',
      MEDIA_UPLOAD_URL_EXPIRES_IN_SECONDS: '900',
    });

    await connectToDatabase({ url: env.MONGODB_URL, name: env.MONGODB_DB_NAME });
    await Promise.all([
      DepartmentModel.init(),
      DesignationModel.init(),
      PermissionRuleModel.init(),
      UserModel.init(),
      DestinationModel.init(),
      MediaFolderModel.init(),
      MediaAssetModel.init(),
    ]);

    const departmentRepository = new MongooseDepartmentRepository();
    const designationRepository = new MongooseDesignationRepository();
    const ruleRepository = new MongoosePermissionRuleRepository();
    const userRepository = new MongooseUserRepository();
    const destinationRepository = new MongooseDestinationRepository();

    const destination = await destinationRepository.save(
      Destination.create(
        {
          name: 'Manali',
          shortDescription: 'Mountain town',
          fullDescription: 'Curated mountain destination.',
          categoryId: 'category-1',
          countryCode: 'IN',
          latitude: 32.2396,
          longitude: 77.1887,
          status: 'draft',
        },
        'actor-1',
      ),
    );
    destinationId = destination.id;

    const mediaDepartment = await departmentRepository.save(
      Department.create({ name: 'Media Team' }),
    );
    const designation = await designationRepository.save(
      Designation.create({ name: 'Media Editor' }),
    );
    await ruleRepository.save(
      PermissionRule.create({
        targetType: 'department',
        targetId: mediaDepartment.id,
        permissions: ['media.manage'],
      }),
    );
    const mediaUser = await userRepository.save(
      User.create({
        firstName: 'Media',
        lastName: 'Editor',
        phoneCountryCode: '+91',
        phoneNumber: '9816044210',
        email: 'media.editor@curiomiles.com',
        departmentId: mediaDepartment.id,
        designationId: designation.id,
      }),
    );
    accessToken = await createTestAccessToken(env, mediaUser.id);

    const plainDepartment = await departmentRepository.save(
      Department.create({ name: 'No Media Access' }),
    );
    const plainUser = await userRepository.save(
      User.create({
        firstName: 'Plain',
        lastName: 'User',
        phoneCountryCode: '+91',
        phoneNumber: '9816044211',
        email: 'plain.user@curiomiles.com',
        departmentId: plainDepartment.id,
        designationId: designation.id,
      }),
    );
    noAccessToken = await createTestAccessToken(env, plainUser.id);

    app = createApp({
      env,
      logger: createLogger(env),
      container: buildContainer(env, {
        mediaStorage: storage,
        mediaDirectUpload: storage,
      }),
    });
  }, 180_000);

  afterAll(async () => {
    await disconnectFromDatabase();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await MediaAssetModel.deleteMany({});
    await MediaFolderModel.deleteMany({});
    storage.objects.clear();
    storage.deleted.length = 0;
    storage.uploadUrlRequests.length = 0;
  });

  async function createFolder(name: string, description = '') {
    const response = await request(app).post('/api/v1/media/folders').send({ name, description });
    expect(response.status).toBe(201);
    return response.body.data as {
      id: string;
      name: string;
      description: string;
      assetCount: number;
    };
  }

  async function uploadAsset(
    folderId: string,
    filename = 'beach.png',
    buffer: Buffer = PNG_BYTES,
    contentType = 'image/png',
    fields: Record<string, string | string[]> = {},
  ) {
    const allFields: Record<string, string | string[]> = {
      title: 'Test media',
      source: 'internal',
      ...fields,
    };
    let pending = request(app)
      .post(`/api/v1/media/folders/${folderId}/assets`)
      .attach('file', buffer, { filename, contentType });
    for (const [key, value] of Object.entries(allFields)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          pending = pending.field(key, item);
        }
      } else {
        pending = pending.field(key, value);
      }
    }
    return pending;
  }

  async function presignUpload(body: Record<string, unknown>) {
    return request(app).post('/api/v1/media/uploads/presign').send(body);
  }

  async function completeUpload(body: Record<string, unknown>) {
    return request(app).post('/api/v1/media/uploads/complete').send(body);
  }

  it('creates, lists, renames, and deletes folders with duplicate checks (BR-025)', async () => {
    const folder = await createFolder('  Stay Photos ', 'Rooms and exteriors');
    expect(folder).toMatchObject({
      name: 'Stay Photos',
      description: 'Rooms and exteriors',
      assetCount: 0,
    });

    const duplicate = await request(app)
      .post('/api/v1/media/folders')
      .send({ name: 'stay photos' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NAME_TAKEN' } });

    const invalid = await request(app).post('/api/v1/media/folders').send({ name: ' ' });
    expect(invalid.status).toBe(400);
    expect(invalid.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const second = await createFolder('Activities');
    const renameConflict = await request(app)
      .patch(`/api/v1/media/folders/${second.id}`)
      .send({ name: 'stay photos' });
    expect(renameConflict.status).toBe(409);
    expect(renameConflict.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NAME_TAKEN' } });

    const renamed = await request(app)
      .patch(`/api/v1/media/folders/${second.id}`)
      .send({ name: 'Activity Photos', description: 'Trek and walks' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({
      id: second.id,
      name: 'Activity Photos',
      description: 'Trek and walks',
    });

    const list = await request(app).get('/api/v1/media/folders');
    expect(list.status).toBe(200);
    expect(list.body.data.map((item: { name: string }) => item.name)).toEqual([
      'Activity Photos',
      'Stay Photos',
    ]);

    const missingId = '0123456789abcdef01234567';
    const missingUpdate = await request(app)
      .patch(`/api/v1/media/folders/${missingId}`)
      .send({ name: 'Nope' });
    expect(missingUpdate.status).toBe(404);
    expect(missingUpdate.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NOT_FOUND' } });

    const deleted = await request(app).delete(`/api/v1/media/folders/${folder.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data).toEqual({ id: folder.id });

    const missingDelete = await request(app).delete(`/api/v1/media/folders/${folder.id}`);
    expect(missingDelete.status).toBe(404);
  });

  it('uploads images and videos with metadata, canonicalizes tags, lists with filters, and returns tag suggestions (BR-025, BR-027)', async () => {
    const folder = await createFolder('Stay Photos');

    const imageUpload = await uploadAsset(folder.id, 'beach.png', PNG_BYTES, 'image/png', {
      title: 'Beach view',
      alt: 'Sandy shore',
      destinationId,
      tags: ['Beach', 'Sunny'],
      source: 'vendor',
      width: '1200',
      height: '800',
      durationSeconds: '5',
    });
    expect(imageUpload.status).toBe(201);
    const image = imageUpload.body.data as {
      id: string;
      folderId: string;
      fileName: string;
      key: string;
      url: string;
      mimeType: string;
      mediaType: string;
      sizeBytes: number;
      title: string;
      alt: string;
      destinationId: string | null;
      destinationName: string | null;
      tags: string[];
      source: string;
    };
    expect(image).toMatchObject({
      folderId: folder.id,
      fileName: 'beach.png',
      mimeType: 'image/png',
      mediaType: 'image',
      sizeBytes: PNG_BYTES.length,
      title: 'Beach view',
      alt: 'Sandy shore',
      destinationId,
      destinationName: 'Manali',
      tags: ['Beach', 'Sunny'],
      source: 'vendor',
      width: 1200,
      height: 800,
      durationSeconds: null,
    });
    expect(image.key).toMatch(
      new RegExp(
        `^website-database-store/media-service/Stay-Photos-${folder.id}/Beach-view-[a-f0-9]{24}\\.png$`,
      ),
    );
    expect(image.url).toBe(`https://media.test/${image.key}`);

    const storedImage = storage.objects.get(image.key);
    expect(storedImage?.contentType).toBe('image/png');
    expect(Buffer.from(storedImage?.body ?? []).equals(PNG_BYTES)).toBe(true);

    const videoUpload = await uploadAsset(folder.id, 'clip.mp4', MP4_BYTES, 'video/mp4', {
      title: 'Property tour',
      tags: ['Beach'],
      width: '1080',
      height: '1920',
      durationSeconds: '12.5',
    });
    expect(videoUpload.status).toBe(201);
    const video = videoUpload.body.data as {
      id: string;
      mimeType: string;
      mediaType: string;
      key: string;
      url: string;
      destinationId: string | null;
      destinationName: string | null;
      tags: string[];
      source: string;
    };
    expect(video).toMatchObject({
      mimeType: 'video/mp4',
      mediaType: 'video',
      destinationId: null,
      destinationName: null,
      tags: ['Beach'],
      source: 'internal',
      width: 1080,
      height: 1920,
      durationSeconds: 12.5,
    });
    expect(video.key).toMatch(/\.mp4$/);
    expect(storage.objects.get(video.key)?.contentType).toBe('video/mp4');

    const canonicalUpload = await uploadAsset(folder.id, 'pool.png', PNG_BYTES, 'image/png', {
      title: 'Pool',
      tags: ['beach', 'beach'],
    });
    expect(canonicalUpload.status).toBe(201);
    expect(canonicalUpload.body.data.tags).toEqual(['Beach']);

    const folders = await request(app).get('/api/v1/media/folders');
    expect(folders.body.data[0].assetCount).toBe(3);

    const allAssets = await request(app).get(`/api/v1/media/assets?folderId=${folder.id}`);
    expect(allAssets.status).toBe(200);
    expect(allAssets.body.data).toHaveLength(3);
    expect(allAssets.body.meta).toEqual({ page: 1, limit: 24, total: 3, totalPages: 1 });

    const videosOnly = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&mediaType=video`,
    );
    expect(videosOnly.status).toBe(200);
    expect(videosOnly.body.data).toHaveLength(1);
    expect(videosOnly.body.data[0].id).toBe(video.id);
    expect(videosOnly.body.meta.total).toBe(1);

    const imagesOnly = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&mediaType=image`,
    );
    expect(imagesOnly.body.data).toHaveLength(2);

    const titleSearch = await request(app).get(`/api/v1/media/assets?folderId=${folder.id}&q=tour`);
    expect(titleSearch.body.data.map((item: { id: string }) => item.id)).toEqual([video.id]);

    const tagFilter = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&tag=beach`,
    );
    expect(tagFilter.body.data).toHaveLength(3);

    const sourceFilter = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&source=vendor`,
    );
    expect(sourceFilter.body.data).toHaveLength(1);
    expect(sourceFilter.body.data[0].id).toBe(image.id);

    const destinationFilter = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&destinationId=${destinationId}`,
    );
    expect(destinationFilter.body.data).toHaveLength(1);
    expect(destinationFilter.body.data[0].destinationName).toBe('Manali');

    const tags = await request(app).get('/api/v1/media/tags');
    expect(tags.status).toBe(200);
    expect(tags.body.data).toEqual([
      { name: 'Beach', assetCount: 3 },
      { name: 'Sunny', assetCount: 1 },
    ]);

    const filteredTags = await request(app).get('/api/v1/media/tags?q=be');
    expect(filteredTags.body.data).toEqual([{ name: 'Beach', assetCount: 3 }]);
    const noTags = await request(app).get('/api/v1/media/tags?q=zz');
    expect(noTags.body.data).toEqual([]);

    const unknownFolder = await request(app).get(
      '/api/v1/media/assets?folderId=0123456789abcdef01234567',
    );
    expect(unknownFolder.status).toBe(404);
    expect(unknownFolder.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NOT_FOUND' } });

    const removed = await request(app).delete(`/api/v1/media/assets/${image.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ id: image.id });
    expect(storage.deleted).toContain(image.key);
    expect(storage.objects.has(image.key)).toBe(false);

    const removedAgain = await request(app).delete(`/api/v1/media/assets/${image.id}`);
    expect(removedAgain.status).toBe(404);
    expect(removedAgain.body).toMatchObject({ error: { code: 'MEDIA_ASSET_NOT_FOUND' } });
  });

  it('updates asset metadata with validation and canonical tags (BR-027)', async () => {
    const folder = await createFolder('Editable');
    const upload = await uploadAsset(folder.id, 'edit.png', PNG_BYTES, 'image/png', {
      title: 'Original title',
      alt: 'Old alt',
      destinationId,
      tags: ['Beach'],
      source: 'internal',
    });
    expect(upload.status).toBe(201);
    const asset = upload.body.data as { id: string; key: string; url: string };

    const updated = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({
        title: ' Updated title ',
        alt: ' New alt ',
        destinationId: null,
        tags: ['beach', 'New Tag', 'new tag'],
        source: 'vendor',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: asset.id,
      fileName: 'edit.png',
      key: asset.key,
      url: asset.url,
      mimeType: 'image/png',
      mediaType: 'image',
      title: 'Updated title',
      alt: 'New alt',
      destinationId: null,
      destinationName: null,
      tags: ['Beach', 'New Tag'],
      source: 'vendor',
    });

    const partial = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ destinationId });
    expect(partial.status).toBe(200);
    expect(partial.body.data).toMatchObject({
      title: 'Updated title',
      alt: 'New alt',
      destinationId,
      destinationName: 'Manali',
      tags: ['Beach', 'New Tag'],
      source: 'vendor',
    });

    const cleared = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ alt: '', destinationId: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data).toMatchObject({
      alt: '',
      destinationId: null,
      destinationName: null,
      title: 'Updated title',
    });

    const invalidDestination = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ destinationId: '0123456789abcdef01234567' });
    expect(invalidDestination.status).toBe(400);
    expect(invalidDestination.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_DESTINATION_INVALID' },
    });

    const invalidTitle = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ title: '' });
    expect(invalidTitle.status).toBe(400);
    expect(invalidTitle.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const invalidSource = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ source: 'partner' });
    expect(invalidSource.status).toBe(400);
    expect(invalidSource.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const invalidTag = await request(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .send({ tags: ['bad,tag'] });
    expect(invalidTag.status).toBe(400);
    expect(invalidTag.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TAG_INVALID' } });

    const unknown = await request(app)
      .patch('/api/v1/media/assets/0123456789abcdef01234567')
      .send({ title: 'Nope' });
    expect(unknown.status).toBe(404);
    expect(unknown.body).toMatchObject({ error: { code: 'MEDIA_ASSET_NOT_FOUND' } });

    const noAccess = await supertest(app)
      .patch(`/api/v1/media/assets/${asset.id}`)
      .set('Authorization', `Bearer ${noAccessToken}`)
      .send({ title: 'Nope' });
    expect(noAccess.status).toBe(403);
  });

  it('rejects missing, non-media, oversized, and invalid-metadata uploads (BR-025, BR-027)', async () => {
    const folder = await createFolder('Validation');

    const missingFile = await request(app)
      .post(`/api/v1/media/folders/${folder.id}/assets`)
      .field('title', 'No file')
      .field('source', 'internal');
    expect(missingFile.status).toBe(400);
    expect(missingFile.body).toMatchObject({ error: { code: 'MEDIA_UPLOAD_INVALID' } });

    const missingTitle = await uploadAsset(folder.id, 'a.png', PNG_BYTES, 'image/png', {
      title: '',
    });
    expect(missingTitle.status).toBe(400);
    expect(missingTitle.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const invalidSource = await uploadAsset(folder.id, 'a.png', PNG_BYTES, 'image/png', {
      title: 'Valid',
      source: 'partner',
    });
    expect(invalidSource.status).toBe(400);
    expect(invalidSource.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const invalidDestination = await uploadAsset(folder.id, 'a.png', PNG_BYTES, 'image/png', {
      title: 'Valid',
      destinationId: '0123456789abcdef01234567',
    });
    expect(invalidDestination.status).toBe(400);
    expect(invalidDestination.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_DESTINATION_INVALID' },
    });

    const longTag = await uploadAsset(folder.id, 'a.png', PNG_BYTES, 'image/png', {
      title: 'Valid',
      tags: ['x'.repeat(41)],
    });
    expect(longTag.status).toBe(400);
    expect(longTag.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });

    const textAsImage = await request(app)
      .post(`/api/v1/media/folders/${folder.id}/assets`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .field('title', 'Fake image')
      .field('source', 'internal');
    expect(textAsImage.status).toBe(400);
    expect(textAsImage.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TYPE_INVALID' } });

    const textFile = await request(app)
      .post(`/api/v1/media/folders/${folder.id}/assets`)
      .attach('file', Buffer.from('hello'), {
        filename: 'note.txt',
        contentType: 'text/plain',
      })
      .field('title', 'Note')
      .field('source', 'internal');
    expect(textFile.status).toBe(400);
    expect(textFile.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TYPE_INVALID' } });

    const emptyFile = await request(app)
      .post(`/api/v1/media/folders/${folder.id}/assets`)
      .attach('file', Buffer.alloc(0), { filename: 'empty.png', contentType: 'image/png' })
      .field('title', 'Empty')
      .field('source', 'internal');
    expect(emptyFile.status).toBe(400);
    expect(emptyFile.body).toMatchObject({ error: { code: 'MEDIA_UPLOAD_INVALID' } });

    const oversized = await request(app)
      .post(`/api/v1/media/folders/${folder.id}/assets`)
      .attach('file', Buffer.concat([PNG_BYTES, Buffer.alloc(1024 * 1024)]), {
        filename: 'huge.png',
        contentType: 'image/png',
      })
      .field('title', 'Huge image')
      .field('source', 'internal');
    expect(oversized.status).toBe(400);
    expect(oversized.body).toMatchObject({ error: { code: 'MEDIA_ASSET_SIZE_INVALID' } });

    const partialDimensions = await uploadAsset(folder.id, 'a.png', PNG_BYTES, 'image/png', {
      title: 'Partial dimensions',
      width: '100',
    });
    expect(partialDimensions.status).toBe(400);
    expect(partialDimensions.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_DIMENSIONS_INVALID' },
    });

    const invalidVideoDuration = await uploadAsset(folder.id, 'clip.mp4', MP4_BYTES, 'video/mp4', {
      title: 'Invalid duration',
      width: '100',
      height: '100',
      durationSeconds: '0',
    });
    expect(invalidVideoDuration.status).toBe(400);
    expect(invalidVideoDuration.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_DURATION_INVALID' },
    });

    const unknownFolder = await uploadAsset('0123456789abcdef01234567');
    expect(unknownFolder.status).toBe(404);
    expect(unknownFolder.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NOT_FOUND' } });
    expect(storage.objects.size).toBe(0);
  });

  it('supports presigned direct uploads for images and videos with validation and cleanup (BR-026, BR-027)', async () => {
    const config = await request(app).get('/api/v1/media/config');
    expect(config.status).toBe(200);
    expect(config.body.data).toEqual({
      directUpload: true,
      maxImageUploadMb: 1,
      maxVideoUploadMb: 2,
    });

    const folder = await createFolder('Direct Uploads');
    const otherFolder = await createFolder('Other Folder');

    const imagePresign = await presignUpload({
      folderId: folder.id,
      fileName: 'direct.png',
      contentType: 'image/png',
      sizeBytes: PNG_BYTES.length,
      title: 'Direct image',
      alt: 'Direct alt',
      destinationId,
      tags: ['Direct', 'direct'],
      source: 'vendor',
      width: 640,
      height: 640,
    });
    expect(imagePresign.status).toBe(200);
    const imageTicket = imagePresign.body.data as {
      uploadUrl: string;
      method: string;
      headers: Record<string, string>;
      key: string;
      expiresInSeconds: number;
    };
    expect(imageTicket).toMatchObject({
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      expiresInSeconds: 900,
    });
    expect(imageTicket.key).toMatch(
      new RegExp(
        `^website-database-store/media-service/Direct-Uploads-${folder.id}/Direct-image-[a-f0-9]{24}\\.png$`,
      ),
    );
    expect(imageTicket.uploadUrl).toBe(`https://upload.test/${imageTicket.key}?signature=test`);
    expect(storage.uploadUrlRequests.at(-1)).toEqual({
      key: imageTicket.key,
      contentType: 'image/png',
      expiresInSeconds: 900,
    });
    expect(storage.objects.has(imageTicket.key)).toBe(false);

    storage.simulateDirectUpload(imageTicket.key, PNG_BYTES, 'image/png');
    const imageComplete = await completeUpload({
      folderId: folder.id,
      key: imageTicket.key,
      fileName: 'direct.png',
      title: 'Direct image',
      alt: 'Direct alt',
      destinationId,
      tags: ['direct'],
      source: 'vendor',
      width: 640,
      height: 640,
    });
    expect(imageComplete.status).toBe(201);
    expect(imageComplete.body.data).toMatchObject({
      folderId: folder.id,
      fileName: 'direct.png',
      key: imageTicket.key,
      url: `https://media.test/${imageTicket.key}`,
      mimeType: 'image/png',
      mediaType: 'image',
      sizeBytes: PNG_BYTES.length,
      title: 'Direct image',
      alt: 'Direct alt',
      destinationId,
      destinationName: 'Manali',
      tags: ['direct'],
      source: 'vendor',
      width: 640,
      height: 640,
      durationSeconds: null,
    });
    expect(storage.objects.has(imageTicket.key)).toBe(true);

    const videoPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'tour.mp4',
      contentType: 'video/mp4',
      sizeBytes: MP4_BYTES.length,
      title: 'Tour video',
      source: 'internal',
      width: 1920,
      height: 1080,
      durationSeconds: 42.5,
    });
    expect(videoPresign.status).toBe(200);
    const videoTicket = videoPresign.body.data as { key: string };
    expect(videoTicket.key).toMatch(/\.mp4$/);
    storage.simulateDirectUpload(videoTicket.key, MP4_BYTES, 'video/mp4');
    const videoComplete = await completeUpload({
      folderId: folder.id,
      key: videoTicket.key,
      fileName: 'tour.mp4',
      title: 'Tour video',
      source: 'internal',
      width: 1920,
      height: 1080,
      durationSeconds: 42.5,
    });
    expect(videoComplete.status).toBe(201);
    expect(videoComplete.body.data).toMatchObject({
      mimeType: 'video/mp4',
      mediaType: 'video',
      title: 'Tour video',
      source: 'internal',
      width: 1920,
      height: 1080,
      durationSeconds: 42.5,
    });

    const videos = await request(app).get(
      `/api/v1/media/assets?folderId=${folder.id}&mediaType=video`,
    );
    expect(videos.body.data).toHaveLength(1);
    expect(videos.body.data[0].id).toBe(videoComplete.body.data.id);

    const invalidTypePresign = await presignUpload({
      folderId: folder.id,
      fileName: 'doc.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100,
      title: 'PDF',
      source: 'internal',
    });
    expect(invalidTypePresign.status).toBe(400);
    expect(invalidTypePresign.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TYPE_INVALID' } });

    const oversizedVideoPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'huge.mp4',
      contentType: 'video/mp4',
      sizeBytes: 2 * 1024 * 1024 + 1,
      title: 'Huge video',
      source: 'internal',
    });
    expect(oversizedVideoPresign.status).toBe(400);
    expect(oversizedVideoPresign.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_SIZE_INVALID' },
    });

    const invalidDestinationPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'direct.png',
      contentType: 'image/png',
      sizeBytes: PNG_BYTES.length,
      title: 'Invalid destination',
      destinationId: '0123456789abcdef01234567',
      source: 'internal',
    });
    expect(invalidDestinationPresign.status).toBe(400);
    expect(invalidDestinationPresign.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_DESTINATION_INVALID' },
    });

    const missingObjectPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'missing.png',
      contentType: 'image/png',
      sizeBytes: PNG_BYTES.length,
      title: 'Missing object',
      source: 'internal',
    });
    const missingObjectComplete = await completeUpload({
      folderId: folder.id,
      key: missingObjectPresign.body.data.key,
      fileName: 'missing.png',
      title: 'Missing object',
      source: 'internal',
    });
    expect(missingObjectComplete.status).toBe(400);
    expect(missingObjectComplete.body).toMatchObject({
      error: { code: 'MEDIA_UPLOAD_OBJECT_NOT_FOUND' },
    });

    const badContentPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'fake.png',
      contentType: 'image/png',
      sizeBytes: 50,
      title: 'Fake image',
      source: 'internal',
    });
    const badContentKey = badContentPresign.body.data.key as string;
    storage.simulateDirectUpload(badContentKey, Buffer.from('not an image'), 'image/png');
    const badContentComplete = await completeUpload({
      folderId: folder.id,
      key: badContentKey,
      fileName: 'fake.png',
      title: 'Fake image',
      source: 'internal',
    });
    expect(badContentComplete.status).toBe(400);
    expect(badContentComplete.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TYPE_INVALID' } });
    expect(storage.objects.has(badContentKey)).toBe(false);

    const mismatchPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'mismatch.png',
      contentType: 'image/png',
      sizeBytes: JPEG_BYTES.length,
      title: 'Mismatch',
      source: 'internal',
    });
    const mismatchKey = mismatchPresign.body.data.key as string;
    storage.simulateDirectUpload(mismatchKey, JPEG_BYTES, 'image/png');
    const mismatchComplete = await completeUpload({
      folderId: folder.id,
      key: mismatchKey,
      fileName: 'mismatch.png',
      title: 'Mismatch',
      source: 'internal',
    });
    expect(mismatchComplete.status).toBe(400);
    expect(mismatchComplete.body).toMatchObject({ error: { code: 'MEDIA_ASSET_TYPE_INVALID' } });
    expect(storage.objects.has(mismatchKey)).toBe(false);

    const otherFolderPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'cross-folder.png',
      contentType: 'image/png',
      sizeBytes: PNG_BYTES.length,
      title: 'Cross folder',
      source: 'internal',
    });
    const crossFolderKey = otherFolderPresign.body.data.key as string;
    storage.simulateDirectUpload(crossFolderKey, PNG_BYTES, 'image/png');
    const crossFolderComplete = await completeUpload({
      folderId: otherFolder.id,
      key: crossFolderKey,
      fileName: 'cross-folder.png',
      title: 'Cross folder',
      source: 'internal',
    });
    expect(crossFolderComplete.status).toBe(400);
    expect(crossFolderComplete.body).toMatchObject({ error: { code: 'MEDIA_ASSET_KEY_INVALID' } });

    const oversizedActualPresign = await presignUpload({
      folderId: folder.id,
      fileName: 'big.mp4',
      contentType: 'video/mp4',
      sizeBytes: MP4_BYTES.length,
      title: 'Big video',
      source: 'internal',
    });
    const oversizedActualKey = oversizedActualPresign.body.data.key as string;
    storage.simulateDirectUpload(
      oversizedActualKey,
      Buffer.concat([MP4_BYTES, Buffer.alloc(2 * 1024 * 1024)]),
      'video/mp4',
    );
    const oversizedActualComplete = await completeUpload({
      folderId: folder.id,
      key: oversizedActualKey,
      fileName: 'big.mp4',
      title: 'Big video',
      source: 'internal',
    });
    expect(oversizedActualComplete.status).toBe(400);
    expect(oversizedActualComplete.body).toMatchObject({
      error: { code: 'MEDIA_ASSET_SIZE_INVALID' },
    });
    expect(storage.objects.has(oversizedActualKey)).toBe(false);
  });

  it('reports direct upload as unavailable when the storage driver does not support it (BR-026)', async () => {
    const localModeApp = createApp({
      env,
      logger: createLogger(env),
      container: buildContainer(env, { mediaStorage: storage }),
    });
    const config = await supertest(localModeApp)
      .get('/api/v1/media/config')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(config.status).toBe(200);
    expect(config.body.data.directUpload).toBe(false);

    const presign = await supertest(localModeApp)
      .post('/api/v1/media/uploads/presign')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        folderId: '0123456789abcdef01234567',
        fileName: 'a.png',
        contentType: 'image/png',
        sizeBytes: 10,
        title: 'Test',
        source: 'internal',
      });
    expect(presign.status).toBe(503);
    expect(presign.body).toMatchObject({ error: { code: 'MEDIA_DIRECT_UPLOAD_UNAVAILABLE' } });
  });

  it('deletes folder contents from storage and the database (BR-025)', async () => {
    const folder = await createFolder('Cascade');
    const first = await uploadAsset(folder.id, 'one.png');
    const second = await uploadAsset(folder.id, 'two.png');
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(storage.objects.size).toBe(2);

    const removed = await request(app).delete(`/api/v1/media/folders/${folder.id}`);
    expect(removed.status).toBe(200);
    expect(storage.objects.size).toBe(0);
    expect(storage.deleted).toHaveLength(2);

    const assets = await request(app).get(`/api/v1/media/assets?folderId=${folder.id}`);
    expect(assets.status).toBe(404);
    expect(assets.body).toMatchObject({ error: { code: 'MEDIA_FOLDER_NOT_FOUND' } });
  });

  it('requires authentication and the media.manage permission (BR-026)', async () => {
    const unauthenticated = await supertest(app).get('/api/v1/media/folders');
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.body).toMatchObject({ error: { code: 'AUTHENTICATION_REQUIRED' } });

    const noAccess = await supertest(app)
      .get('/api/v1/media/folders')
      .set('Authorization', `Bearer ${noAccessToken}`);
    expect(noAccess.status).toBe(403);
    expect(noAccess.body).toMatchObject({ error: { code: 'PERMISSION_DENIED' } });

    const createNoAccess = await supertest(app)
      .post('/api/v1/media/folders')
      .set('Authorization', `Bearer ${noAccessToken}`)
      .send({ name: 'Blocked' });
    expect(createNoAccess.status).toBe(403);
  });
});
