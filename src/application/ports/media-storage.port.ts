export interface MediaStorageUploadInput {
  key: string;
  body: Uint8Array;
  contentType: string;
}

/** Object storage boundary for media files (S3 in production, local disk in development). */
export interface MediaStoragePort {
  uploadObject(input: MediaStorageUploadInput): Promise<void>;
  deleteObjects(keys: string[]): Promise<void>;
  publicUrl(key: string): string;
}
