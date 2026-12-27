# ADR-0003: Destination geo master, streaming import, and backend RBAC

- **Status:** Accepted
- **Date:** 2026-12-27
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md), [API reference](../api.md)

## Context

The internal dashboard needs an India-first, multi-country-ready geographical
master (GeoNames) and a separate curated destination layer. The source datasets
are large (India country dump ~660k rows; alternateNamesV2 ~787 MB
uncompressed) and must be imported repeatedly without duplicates, without
losing internal places, and without blocking or exposing raw filesystem
controls to regular users. Existing authentication and frontend-only RBAC need
backend enforcement for destination actions.

## Decision

- Persist generic collections: `countries`, `geoPlaces`, `geoPlaceNames`,
  `geoPlaceRelations`, `geoFeatureClasses`, `geoFeatureCodes`,
  `destinationCategories`, `destinations`, `importJobs`, `auditLogs`.
  `geoPlaces` stores GeoJSON `location` and preserves GeoNames identity; curated
  `destinations` reference places optionally and may create internal places
  without GeoNames IDs.
- Stream importer files using `unzip -p` + readline and batch `bulkWrite`
  upserts. Alternate names are filtered by a compact set of the imported
  country's GeoNames IDs and persisted per-name. Dry-run performs parsing and
  validation without writes. Import jobs run asynchronously with progress and
  capped error logs.
- Search uses MongoDB indexes (anchored prefix/token/alternate-name indexes,
  `2dsphere` for nearby, population sort index) and a bounded typo fallback;
  Atlas Search integration can replace the fallback later without changing API
  contracts.
- Enforce destination permissions in backend middleware using existing
  department/designation rules plus new `destination.*` permission keys.
- Frontend uses Leaflet + OpenStreetMap tiles (no API key by default; optional
  `VITE_MAP_TILE_URL`/`VITE_MAP_ATTRIBUTION` overrides) inside the existing
  React/shadcn dashboard.

## Consequences

**Positive**

- Multi-country support is schema-neutral; re-import is idempotent; internal
  places survive imports; large files do not get loaded into memory.
- Backend RBAC protects import/destination mutations; audit and import history
  are queryable.

**Negative / costs**

- MongoDB standalone deployments lack Atlas Search; substring/fuzzy quality is
  limited to indexed fallback behavior.
- Import requires the `unzip` binary in the import runtime and can take minutes
  depending on host/disk performance.
- Search indexes add write overhead to large imports.

## Alternatives considered

- **Embed alternate names inside each place:** simple reads but huge documents
  and index bloat; rejected in favor of `geoPlaceNames`.
- **External search service immediately:** better ranking/fuzzy behavior but
  adds operations and another datastore before needed.
- **Import synchronously in HTTP request:** simpler progress, but request
  timeouts for full India data; rejected in favor of background job polling.
