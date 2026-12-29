export interface MediaDirectUploadTarget {
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface MediaObjectInfo {
  contentType: string;
  sizeBytes: number;
}

/** Direct browser-to-object-storage upload support (S3 presigned PUT). */
export interface MediaDirectUploadPort {
  createUploadUrl(input: {
    key: string;
    contentType: string;
    expiresInSeconds: number;
  }): Promise<MediaDirectUploadTarget>;
  readObjectHead(key: string, maxBytes: number): Promise<Uint8Array | null>;
  inspectObject(key: string): Promise<MediaObjectInfo | null>;
}
