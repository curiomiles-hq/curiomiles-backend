# ADR-0004: Media gallery storage on S3 with backend-proxied uploads

- **Status:** Superseded by ADR-0005
- **Date:** 2026-12-29
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md), [API reference](../api.md)

## Context

Internal teams need a shared media gallery with folders and image uploads that
produce stable links usable by stays, activities, transports, and destinations.
Images must live in S3-compatible object storage in production, while local
development and tests must run without AWS credentials. The API deploys as a
Vercel Function, whose request body limit is 4.5 MB, and the existing forms
require http(s) image URLs.

## Decision

- Store folder and asset metadata in MongoDB collections `mediaFolders`
  (unique case-insensitive `nameKey`) and `mediaAssets` (`folderId`, `key`,
  `url`, `mimeType`, `sizeBytes`, `alt`, `createdBy`). Object keys follow
  `media/<folderId>/<uuid>.<ext>`.
- Upload images through the backend (`POST /api/v1/media/folders/:folderId/assets`,
  multipart field `file`) using `multer` memory storage, validate file type from
  magic bytes, and store objects through a `MediaStoragePort`.
- Implement `S3MediaStorageAdapter` with `@aws-sdk/client-s3`
  (`AWS_REGION`, `AWS_S3_BUCKET`, optional credentials/endpoint/CDN public base)
  and a `LocalMediaStorageAdapter` that writes under `MEDIA_LOCAL_DIR` and is
  selected automatically in development when no bucket is configured. Public
  URLs are stored on the asset and returned as the image link.
- Gate the Media tab and all media APIs with a new `media.manage` permission
  key. The frontend resizes/converts raster uploads to WebP (max edge 2000 px)
  before upload and uses a shared media picker dialog in the stay, activity,
  transport, and destination forms.

## Consequences

**Positive**

- One gallery and URL source for every image field; forms no longer accept
  pasted external URLs.
- Metadata queries are fast and Mongo-backed; binary data stays out of MongoDB.
- Local development and tests work without cloud configuration, and the storage
  port is swappable for R2/MinIO/CDN setups.

**Negative / costs**

- Production requires S3 credentials and a bucket policy (or CDN public base)
  that allows public reads of uploaded objects; without it links will not load.
- Vercel's 4.5 MB request limit still applies to proxied uploads; raster images
  are compressed client-side and `MEDIA_MAX_UPLOAD_MB` can be lowered to 4 in
  Vercel environments. Large animated GIFs are not re-encoded.
- Deleting a folder removes its stored objects; any saved document still
  referencing those URLs (`stay`, `activity`, `transport`, `destination`) will
  show broken images and is not prevented by the media service.

## Alternatives considered

- **Presigned direct-to-S3 uploads:** avoids the Vercel body limit but requires
  browser CORS setup on the bucket, a two-step upload/finalize flow, and a
  signing fallback for local development; rejected for a simpler single-request
  upload flow with client-side compression.
- **Store image bytes in MongoDB:** rejected because of document size limits
  and poor delivery characteristics.
- **Keep URL inputs only:** rejected because the product needs managed folders,
  uploads, and a consistent S3 link source across supply forms.
