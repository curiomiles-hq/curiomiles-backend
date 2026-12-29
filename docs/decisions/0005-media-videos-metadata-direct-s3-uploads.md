# ADR-0005: Media videos, metadata, and direct S3 uploads

- **Status:** Accepted
- **Date:** 2026-12-29
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md), [API reference](../api.md), [ADR-0004](0004-media-gallery-s3-storage.md)

## Context

The media gallery initially supported images only, uploaded through the backend
Vercel Function. Users now need video uploads too, with automatic image/video
detection, image/video filters, and upload metadata (title, alt text, a
destination chosen from the destination service, tags with existing-tag
suggestions to avoid duplicates, and an Internal/Vendor source). Vercel
Functions limit request bodies to 4.5 MB, so video uploads cannot pass through
the backend in production. ADR-0004 chose backend-proxied S3 uploads; this
decision supersedes that upload-transport choice.

## Decision

- Extend `mediaAssets` with `mediaType` (`image`/`video`), `title`, `alt`,
  `destinationId`, `tags`, and `source` (`internal`/`vendor`), and detect
  `mediaType`/`mimeType` from file magic bytes (JPEG/PNG/WebP/GIF and
  MP4/WebM/QuickTime). Separate size limits apply:
  `MEDIA_MAX_UPLOAD_MB` (images) and `MEDIA_MAX_VIDEO_UPLOAD_MB` (videos).
- Expose `GET /api/v1/media/config` with `directUpload` and size limits. When
  S3 is configured, the frontend uploads files directly to S3 using a presigned
  `PUT` URL from `POST /media/uploads/presign`, then calls
  `POST /media/uploads/complete`; the backend reads the object head from S3 to
  verify magic bytes, extension match, and size, deletes invalid objects, and
  persists the asset. When local disk storage is active the frontend keeps
  using the multipart backend endpoint.
- Validate `destinationId` through `DestinationReferencePort` and return the
  resolved destination name in media DTOs. Canonicalize tags case-insensitively
  against existing tags and expose `GET /api/v1/media/tags?q=` for suggestions.
- Add a shared frontend upload dialog collecting per-file title/alt plus shared
  destination, tags, and source, and add an All/Images/Videos filter to the
  Media tab. Form pickers continue to select images only.

## Consequences

**Positive**

- Large video and image uploads work from the Vercel-hosted frontend without
  passing through the 4.5 MB function body limit, while local development and
  tests keep a simple multipart disk path.
- Media type is identified automatically from file bytes on both upload paths,
  and metadata drives filtering, tags, and destination display.
- Tag suggestions plus case-insensitive canonicalization avoid duplicate tag
  variants; destination references are validated and resolved in one place.

**Negative / costs**

- Direct S3 uploads require a bucket CORS rule allowing `PUT` with the
  `Content-Type` header from the frontend origin(s).
- Presigned uploads involve two API calls (presign + complete); abandoned
  uploads can leave orphan objects in S3 until a lifecycle rule cleans them.
- Invalid uploads are read back from S3 (object head + metadata) to validate
  their type and size.
- No video transcoding/poster generation is included yet; videos are stored
  and served as uploaded.

## Alternatives considered

- **Stream multipart uploads through the backend:** avoids S3 CORS but still
  hits Vercel's 4.5 MB request-body limit for videos and requires streaming
  multipart plumbing; rejected.
- **Presigned uploads only for videos:** would split the frontend/backend flow
  and duplicate validation paths; using direct uploads for all media when S3 is
  active keeps one path per storage driver.
- **Separate video collection/service:** unnecessary; a `mediaType` field keeps
  folders, tags, filters, and pickers unified.
