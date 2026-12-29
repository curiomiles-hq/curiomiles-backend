# ADR-0006: Prefix media S3 objects under website-database-store/

- **Status:** Accepted
- **Date:** 2026-12-29
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md), [ADR-0005](0005-media-videos-metadata-direct-s3-uploads.md)

## Context

The `curiomiles-stores` S3 bucket is shared across Curiomiles stores and
applications. Media gallery objects were previously written directly under
`media/<folderId>/<uuid>.<ext>`, mixing them with any other bucket usage. The
team wants all media gallery folders and files stored under a single top-level
`website-database-store/media-service/` folder in the bucket.

## Decision

- Generate new media gallery storage keys as
  `website-database-store/media-service/{name}-{folderId}/{imageName}-{assetId}.{ext}` via
  `MEDIA_STORAGE_PREFIX`, `buildMediaFolderKeyPrefix`, and
  `buildMediaObjectKey` in `media-asset.entity.ts` (folder/title names are
  sanitized, spaces become hyphens; the folder id suffix keeps paths unique
  across renamed/duplicate names; `assetId` is the MongoDB ObjectId
  pre-allocated through `MediaAssetRepository.generateId` and inserted by
  `MediaAssetRepository.insert`; image name uses the title and falls back to
  the file base name).
- Validate new asset keys against this prefix and presigned-upload completion
  keys against the `website-database-store/media-service/*-{folderId}/{name}-{assetId}.{ext}`
  shape (`MEDIA_ASSET_KEY_INVALID` otherwise).
- Keep existing objects under `media/<folderId>/...` readable: the S3 bucket
  policy allows public `s3:GetObject` for both
  `website-database-store/*` and legacy `media/*`. Legacy asset documents keep
  their stored key/URL and remain editable/deletable without migration.
- Local development storage stores the same relative keys under
  `MEDIA_LOCAL_DIR`.

## Consequences

**Positive**

- All new media gallery content is grouped under one recognizable
  `website-database-store/media-service/` folder in the shared bucket.
- Existing media links remain valid; no data migration is required.

**Negative / costs**

- Two public-read prefixes (`website-database-store/*` and legacy `media/*`)
  coexist until legacy objects are migrated or removed.
- Older documentation/objects referencing `media/<folderId>/...` describe the
  legacy layout only.

## Alternatives considered

- **Migrate all existing objects and documents immediately:** requires copying
  S3 objects and rewriting stored URLs across media assets and any supply
  records referencing them; deferred because legacy compatibility is
  sufficient.
- **Use gallery folder names as S3 folders:** improves console readability but
  folder renames/collisions would orphan or overwrite paths; stable folder IDs
  are kept.
