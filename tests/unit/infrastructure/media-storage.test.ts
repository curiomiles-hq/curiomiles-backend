import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalMediaStorageAdapter } from '../../../src/infrastructure/media/local-media-storage.adapter.js';
import { S3MediaStorageAdapter } from '../../../src/infrastructure/media/s3-media-storage.adapter.js';

const BASE_S3_CONFIG = {
  region: 'ap-south-1',
  bucket: 'curiomiles-media',
  accessKeyId: '',
  secretAccessKey: '',
  sessionToken: '',
  endpoint: '',
  publicBaseUrl: '',
  forcePathStyle: false,
};

describe('S3MediaStorageAdapter', () => {
  it('builds S3, CDN, and S3-compatible public URLs (BR-025)', () => {
    const s3 = new S3MediaStorageAdapter(BASE_S3_CONFIG);
    expect(s3.publicUrl('media/folder-1/file name.webp')).toBe(
      'https://curiomiles-media.s3.ap-south-1.amazonaws.com/media/folder-1/file%20name.webp',
    );

    const cdn = new S3MediaStorageAdapter({
      ...BASE_S3_CONFIG,
      publicBaseUrl: 'https://cdn.curiomiles.com/',
    });
    expect(cdn.publicUrl('media/folder-1/file.webp')).toBe(
      'https://cdn.curiomiles.com/media/folder-1/file.webp',
    );

    const minio = new S3MediaStorageAdapter({
      ...BASE_S3_CONFIG,
      endpoint: 'https://minio.example.com/',
      forcePathStyle: true,
    });
    expect(minio.publicUrl('media/folder-1/file.webp')).toBe(
      'https://minio.example.com/curiomiles-media/media/folder-1/file.webp',
    );
  });

  it('signs presigned PUT upload URLs for direct browser uploads (BR-026)', async () => {
    const s3 = new S3MediaStorageAdapter({
      ...BASE_S3_CONFIG,
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'secret-example',
    });
    const target = await s3.createUploadUrl({
      key: 'media/folder-1/video.mp4',
      contentType: 'video/mp4',
      expiresInSeconds: 900,
    });
    expect(target).toMatchObject({
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4' },
      expiresInSeconds: 900,
    });
    const url = new URL(target.uploadUrl);
    expect(url.host).toBe('curiomiles-media.s3.ap-south-1.amazonaws.com');
    expect(url.pathname).toBe('/media/folder-1/video.mp4');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-Signature')).toBeTruthy();
  });

  it('fails with MEDIA_STORAGE_NOT_CONFIGURED when no bucket is set (BR-025)', async () => {
    const unconfigured = new S3MediaStorageAdapter({ ...BASE_S3_CONFIG, bucket: '' });
    expect(() => unconfigured.publicUrl('media/folder/file.png')).toThrowError(
      /Media storage is not configured/,
    );
    await expect(
      unconfigured.uploadObject({
        key: 'media/folder/file.png',
        body: new Uint8Array([1]),
        contentType: 'image/png',
      }),
    ).rejects.toMatchObject({ code: 'MEDIA_STORAGE_NOT_CONFIGURED' });
    await expect(
      unconfigured.createUploadUrl({
        key: 'media/folder/file.png',
        contentType: 'image/png',
        expiresInSeconds: 900,
      }),
    ).rejects.toMatchObject({ code: 'MEDIA_STORAGE_NOT_CONFIGURED' });
  });
});

describe('LocalMediaStorageAdapter', () => {
  const directories: string[] = [];

  afterEach(async () => {
    await Promise.all(
      directories.map((directory) => rm(directory, { recursive: true, force: true })),
    );
    directories.length = 0;
  });

  it('writes, links, and deletes local files for development (BR-025)', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'curiomiles-media-'));
    directories.push(directory);
    const adapter = new LocalMediaStorageAdapter(directory);
    const body = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

    await adapter.uploadObject({ key: 'media/folder-1/file.png', body, contentType: 'image/png' });
    expect(new Uint8Array(await readFile(join(directory, 'media/folder-1/file.png')))).toEqual(
      body,
    );
    expect(adapter.publicUrl('media/folder-1/file.png')).toBe(
      'http://localhost:4000/api/v1/media/files/media/folder-1/file.png',
    );

    await adapter.deleteObjects(['media/folder-1/file.png']);
    await expect(stat(join(directory, 'media/folder-1/file.png'))).rejects.toThrowError(/ENOENT/);
  });

  it('rejects keys that escape the storage directory (BR-025)', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'curiomiles-media-'));
    directories.push(directory);
    const adapter = new LocalMediaStorageAdapter(directory);
    await expect(
      adapter.uploadObject({
        key: 'media/../../escape.png',
        body: new Uint8Array([1]),
        contentType: 'image/png',
      }),
    ).rejects.toThrowError(/Invalid media storage key/);
  });
});
