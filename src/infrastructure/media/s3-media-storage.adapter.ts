import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { ServiceUnavailableError } from '../../application/errors/application.error.js';
import type {
  MediaDirectUploadPort,
  MediaDirectUploadTarget,
  MediaObjectInfo,
} from '../../application/ports/media-direct-upload.port.js';
import type {
  MediaStoragePort,
  MediaStorageUploadInput,
} from '../../application/ports/media-storage.port.js';

export interface S3MediaStorageConfig {
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
  endpoint: string;
  publicBaseUrl: string;
  forcePathStyle: boolean;
}

function encodeKey(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    candidate.name === 'NotFound' ||
    candidate.name === 'NoSuchKey' ||
    candidate.$metadata?.httpStatusCode === 404
  );
}

export class S3MediaStorageAdapter implements MediaStoragePort, MediaDirectUploadPort {
  private readonly client: S3Client | null;

  constructor(private readonly config: S3MediaStorageConfig) {
    if (!config.bucket) {
      this.client = null;
      return;
    }
    const endpoint = config.endpoint || undefined;
    this.client = new S3Client({
      region: config.region,
      // Presigned PUT URLs are sent by browsers with the real payload; the SDK's
      // default flexible-checksums mode computes a checksum over an empty body
      // while signing, producing x-amz-checksum-* parameters that fail uploads.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      ...(endpoint ? { endpoint, forcePathStyle: config.forcePathStyle } : {}),
      ...(config.accessKeyId && config.secretAccessKey
        ? {
            credentials: {
              accessKeyId: config.accessKeyId,
              secretAccessKey: config.secretAccessKey,
              ...(config.sessionToken ? { sessionToken: config.sessionToken } : {}),
            },
          }
        : {}),
    });
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new ServiceUnavailableError(
        'Media storage is not configured.',
        'MEDIA_STORAGE_NOT_CONFIGURED',
      );
    }
    return this.client;
  }

  async uploadObject(input: MediaStorageUploadInput): Promise<void> {
    const client = this.requireClient();
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: input.key,
          Body: input.body,
          ContentType: input.contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
    } catch (error) {
      throw new ServiceUnavailableError(
        'Could not store the image in S3.',
        'MEDIA_STORAGE_UNAVAILABLE',
        {
          cause: error,
        },
      );
    }
  }

  async deleteObjects(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const client = this.requireClient();
    for (let index = 0; index < keys.length; index += 1000) {
      const chunk = keys.slice(index, index + 1000).map((key) => ({ Key: key }));
      try {
        await client.send(
          new DeleteObjectsCommand({
            Bucket: this.config.bucket,
            Delete: { Objects: chunk, Quiet: true },
          }),
        );
      } catch (error) {
        throw new ServiceUnavailableError(
          'Could not delete images from S3.',
          'MEDIA_STORAGE_UNAVAILABLE',
          { cause: error },
        );
      }
    }
  }

  async createUploadUrl(input: {
    key: string;
    contentType: string;
    expiresInSeconds: number;
  }): Promise<MediaDirectUploadTarget> {
    const client = this.requireClient();
    try {
      const uploadUrl = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: input.key,
          ContentType: input.contentType,
        }),
        { expiresIn: input.expiresInSeconds },
      );
      return {
        uploadUrl,
        method: 'PUT',
        headers: { 'Content-Type': input.contentType },
        expiresInSeconds: input.expiresInSeconds,
      };
    } catch (error) {
      throw new ServiceUnavailableError(
        'Could not prepare the upload in S3.',
        'MEDIA_STORAGE_UNAVAILABLE',
        { cause: error },
      );
    }
  }

  async readObjectHead(key: string, maxBytes: number): Promise<Uint8Array | null> {
    const client = this.requireClient();
    try {
      const result = await client.send(
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          Range: `bytes=0-${Math.max(0, maxBytes - 1)}`,
        }),
      );
      if (!result.Body) return null;
      return await result.Body.transformToByteArray();
    } catch (error) {
      if (isNotFoundError(error)) return null;
      throw new ServiceUnavailableError(
        'Could not read the uploaded file from S3.',
        'MEDIA_STORAGE_UNAVAILABLE',
        { cause: error },
      );
    }
  }

  async inspectObject(key: string): Promise<MediaObjectInfo | null> {
    const client = this.requireClient();
    try {
      const result = await client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      );
      return {
        contentType: result.ContentType ?? '',
        sizeBytes: result.ContentLength ?? 0,
      };
    } catch (error) {
      if (isNotFoundError(error)) return null;
      throw new ServiceUnavailableError(
        'Could not inspect the uploaded file in S3.',
        'MEDIA_STORAGE_UNAVAILABLE',
        { cause: error },
      );
    }
  }

  publicUrl(key: string): string {
    if (!this.config.bucket) {
      throw new ServiceUnavailableError(
        'Media storage is not configured.',
        'MEDIA_STORAGE_NOT_CONFIGURED',
      );
    }
    const encodedKey = encodeKey(key);
    if (this.config.publicBaseUrl) {
      return `${this.config.publicBaseUrl.replace(/\/$/, '')}/${encodedKey}`;
    }
    if (this.config.endpoint) {
      const endpoint = this.config.endpoint.replace(/\/$/, '');
      if (this.config.forcePathStyle) {
        return `${endpoint}/${encodeURIComponent(this.config.bucket)}/${encodedKey}`;
      }
      const host = new URL(endpoint).host;
      return `https://${this.config.bucket}.${host}/${encodedKey}`;
    }
    return `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${encodedKey}`;
  }
}
