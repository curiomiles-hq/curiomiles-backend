# Architecture

## Layers and dependency rule

```
domain          → depends on nothing
application     → depends on domain
infrastructure  → depends on domain + application (implements ports)
presentation    → depends on domain + application (calls use cases)
main            → composition root, may depend on everything
```

The rule is enforced by ESLint `import/no-restricted-paths` zones in
`eslint.config.js`. Only `src/main/` wires adapters to use cases.

## Module map

```
src/
├── domain/
│   ├── entities/stay.entity.ts              # Stay invariants + validation
│   ├── entities/supply-option.entity.ts     # Supply option master records
│   ├── entities/transport.entity.ts         # Transport invariants + validation
│   ├── entities/activity.entity.ts          # Activity invariants + validation
│   ├── entities/user.entity.ts              # User invariants + validation
│   ├── entities/department.entity.ts        # Department master record
│   ├── entities/designation.entity.ts       # Designation master record
│   ├── entities/permission-rule.entity.ts   # Permission keys + target types
│   ├── entities/geo-place.entity.ts          # Raw/internal geographical place invariants
│   ├── entities/country.entity.ts            # Country metadata
│   ├── entities/destination.entity.ts        # Curated destination + workflow rules
│   ├── entities/destination-category.entity.ts # Destination taxonomy
│   ├── entities/media-folder.entity.ts       # Media gallery folder invariants
│   ├── entities/media-asset.entity.ts        # Media image/video asset invariants + metadata
│   ├── entities/product.entity.ts            # Product catalogue invariants + lifecycle
│   ├── entities/product-option.entity.ts     # Product audience/theme option masters
│   ├── entities/import-job.entity.ts         # Import job progress/error types
│   ├── entities/audit-log.entity.ts          # Audit log record types
│   ├── services/geo-text.ts                  # Unicode normalization/tokenize/Levenshtein
│   ├── services/media-type.ts                # Image/video format detection from magic bytes
│   ├── repositories/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.repository.ts
│   ├── repositories/{geo,destination,destination-category,import-job,audit-log,media-folder,media-asset}.repository.ts
│   ├── repositories/{product,product-option}.repository.ts
│   └── errors/domain.error.ts               # transport-agnostic business errors
├── application/
│   ├── constants/permission-catalog.ts      # Permission key labels/descriptions
│   ├── dtos/{stay,supply-option,transport,activity,user,access,ref}.dto.ts
│   ├── dtos/{geo,destination,import-job,media,product}.dto.ts
│   ├── mappers/{stay,supply-option,transport,activity,user,access}.mapper.ts
│   ├── mappers/{geo,destination,media,product}.mapper.ts
│   ├── services/{supply-option,user-reference}-validator.ts
│   ├── services/{geo-lookup,destination-lookup,destination-reference-resolver}.ts
│   ├── services/effective-permissions.ts    # combines department + designation rules
│   ├── ports/{token-service,google-identity-verifier,destination-reference,media-storage,media-direct-upload}.port.ts
│   ├── use-cases/auth/{login-with-google,get-current-session,verify-access-token}.use-case.ts
│   ├── use-cases/stays/{list,create,update}-stay.use-case.ts
│   ├── use-cases/stays/{list-stay-options,create-amenity}.use-case.ts
│   ├── use-cases/transports/{list,create,update}-transport.use-case.ts
│   ├── use-cases/activities/{list,create,update}-activity.use-case.ts
│   ├── use-cases/supply-options/{list,create,update,delete}-supply-option.use-case.ts
│   ├── use-cases/users/{list,create,update}-user.use-case.ts
│   ├── use-cases/departments/{list,create,update,delete}-department.use-case.ts
│   ├── use-cases/designations/{list,create,update,delete}-designation.use-case.ts
│   ├── use-cases/permissions/{get-permission-settings,set-permission-rule,get-user-permissions}.use-case.ts
│   ├── use-cases/auth/check-permission.use-case.ts
│   ├── use-cases/geo/{geo-search,geo-details}.use-cases.ts
│   ├── use-cases/destinations/destination.use-cases.ts
│   ├── use-cases/destination-categories/destination-category.use-cases.ts
│   ├── use-cases/geo-imports/geo-import.use-cases.ts
│   ├── use-cases/media/media.use-cases.ts
│   ├── use-cases/products/product.use-cases.ts
│   ├── use-cases/products/product-option.use-cases.ts
│   ├── ports/geo-import.port.ts
│   └── errors/application.error.ts          # use-case errors mapped to HTTP
├── infrastructure/
│   ├── auth/{google-auth-library-identity-verifier,jose-token-service}.ts
│   ├── config/env.ts                        # Zod-validated environment + JWT/Google SSO vars
│   ├── logging/logger.ts                    # pino factory
│   ├── destination/destination-reference.adapter.ts # Destination link resolver adapter
│   ├── media/{s3,local}-media-storage.adapter.ts # Media object storage (S3 / local dev)
│   ├── geo-import/geonames-importer.ts       # Streaming GeoNames importer
│   └── database/mongoose/
│       ├── connection.ts                    # connect/disconnect helpers
│       ├── object-id.ts                     # ObjectId parsing/serialization helpers
│       ├── strip-document-meta.ts            # Strip domain id/timestamps before writes
│       ├── models/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.model.ts
│       ├── models/{country,geo-place,geo-place-name,geo-place-relation,geo-feature-class,geo-feature-code,destination-category,destination,import-job,audit-log,media-folder,media-asset}.model.ts
│       ├── models/{product,product-option}.model.ts
│       ├── mappers/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.mapper.ts
│       ├── mappers/{geo,destination,media,product}.mapper.ts
│       └── repositories/mongoose-{stay,supply-option,transport,activity,user,department,designation,permission-rule,geo,destination,destination-category,import-job,audit-log,media-folder,media-asset,product,product-option}.repository.ts
├── presentation/http/
│   ├── controllers/{auth,stay,transport,activity,supply-option,user,department,designation,permission}.controller.ts
│   ├── controllers/{geo,destination,destination-category,geo-import,media,product}.controller.ts
│   ├── schemas/{auth,stay,transport,activity,supply-option,user,access}.schemas.ts
│   ├── schemas/{geo,destination,geo-import,media,product}.schemas.ts
│   ├── routes/{api,stay,transport,activity,supply-option,user,department,designation,permission}.routes.ts
│   ├── routes/{geo,destination,destination-category,geo-import,media,product}.routes.ts
│   ├── middlewares/{auth,error-handler,not-found,media-upload}.middleware.ts
│   └── middlewares/permission.middleware.ts
├── main/
│   ├── container.ts                         # ports → adapters → use cases
│   ├── app.ts                               # Express app factory (testable)
│   ├── server.ts                            # Bootstrap + graceful shutdown
│   ├── supply-option-seed.ts                # Standard option seeds (all categories)
│   ├── access-seed.ts                       # Default departments/designations
│   ├── seed-stays-sample.ts                 # Sample options + stays seed
│   ├── seed-transports-sample.ts            # Sample transports seed
│   ├── seed-activities-sample.ts            # Sample activities seed
│   ├── seed-users-sample.ts                 # Sample masters/users + pratiyush admin + founder rule
│   ├── migrate-stays-to-option-ids.ts       # Legacy stay names → option ids
│   ├── migrate-transports-to-option-ids.ts  # Legacy transport enums → option ids
│   ├── migrate-activities-to-option-ids.ts  # Legacy activity categories → option ids
│   ├── migrate-users-to-entity-ids.ts       # Legacy user department/designation → ids
│   ├── migrate-ids-to-mongodb-ids.ts        # Legacy custom ids → MongoDB ObjectId _id
│   ├── import-geonames.ts                    # CLI: npm run geo:import -- --country IN
│   └── seed-destination-categories.ts        # Default destination taxonomy
└── server.ts                                # Vercel serverless entrypoint
```

## Runtime request flow

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Express router (/api/v1)
    participant Ctl as StayController
    participant Z as Zod schema
    participant UC as ListStaysUseCase
    participant Repo as MongooseStayRepository
    participant DB as MongoDB
    C->>R: GET /api/v1/supply/stays?page=1&limit=9&destination=Spiti
    R->>Ctl: list()
    Ctl->>Z: parse query
    Z-->>Ctl: validated query
    Ctl->>UC: execute(query)
    UC->>Repo: list(query)
    Repo->>DB: find + countDocuments + distinct facets
    DB-->>Repo: documents + counts
    Repo-->>UC: items + total + facets
    UC-->>Ctl: DTOs + meta
    Ctl-->>C: 200 { data, meta }
```

The base app also exposes `GET /health`, which does not touch MongoDB.

## Entry points

- `src/main/server.ts` — long-running process for local development and
  container hosting: loads `.env` when present, connects MongoDB, listens on
  `PORT`, and shuts down gracefully.
- `src/server.ts` — Vercel serverless entrypoint. Vercel detects Express from a
  `server`, `app`, or `index` file at the root or in `src/` **that imports
  `express` directly**, then invokes the default-exported app as a single
  function. It caches one retryable MongoDB connection per warm instance and
  waits for it through `beforeApiRoutes` before serving `/api/v1`.

## Composition root

`src/main/container.ts` constructs the Mongoose repositories (including
department, designation, permission-rule, and user), `JoseTokenService`,
`GoogleAuthLibraryIdentityVerifier`, the stay/option/
transport/activity/supply-option/user/access/auth use cases, the auth
middleware, the destination repositories/use cases, `GeoNamesImporter`,
`CheckPermissionUseCase` (permission middleware factory), and the controllers
(`AuthController`, `StayController`, `TransportController`,
`ActivityController`, `SupplyOptionController`, `UserController`,
`DepartmentController`, `DesignationController`, `PermissionController`,
`GeoController`, `DestinationController`, `DestinationCategoryController`,
`GeoImportController`, `MediaController`), the media storage adapter (S3 or local
development disk), and the multipart upload middleware, then `createApp` injects
them into the API router. No
other layer instantiates adapters. New modules extend the container and router.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, `LOG_LEVEL`, `JWT_SECRET`,
  `JWT_EXPIRES_IN`, `GOOGLE_CLIENT_ID`, `GOOGLE_ALLOWED_DOMAIN`,
  `GOOGLE_ADMIN_EMAIL`, `GEONAMES_DATA_DIR`, and the media storage settings
  (`MEDIA_STORAGE_DRIVER`, `MEDIA_LOCAL_DIR`, `MEDIA_LOCAL_PUBLIC_BASE_URL`,
  `MEDIA_MAX_UPLOAD_MB`, `MEDIA_MAX_VIDEO_UPLOAD_MB`,
  `MEDIA_UPLOAD_URL_EXPIRES_IN_SECONDS`, `AWS_REGION`, `AWS_S3_BUCKET`,
  `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`,
  `AWS_S3_ENDPOINT`, `AWS_S3_PUBLIC_BASE_URL`, `AWS_S3_FORCE_PATH_STYLE`).
  Invalid configuration fails fast at startup; production rejects the built-in
  development `JWT_SECRET`.
- `src/infrastructure/logging/logger.ts` creates pino (pretty in development).
- `GET /health` reports service status without touching the database.
- Errors are logged by `createErrorHandler`; responses never leak stack traces.

## Data

- Every persisted document uses MongoDB's default `_id` ObjectId as its only
  primary identifier; there is no custom `id` field in any collection. Mappers
  expose `_id.toString()` as the API/domain `id`, and reference fields store
  ObjectId hex strings. `src/infrastructure/database/mongoose/object-id.ts`
  provides `parseObjectId`/`toIdString`; malformed ids behave as missing
  records. `npm run migrate:mongodb-ids` converts legacy custom-id data and
  drops the old `id_1` indexes.
- MongoDB collection `supply_stays` stores stays; photos are embedded
  subdocuments with `url`, `tag`, and optional `alt`. Stays store optional
  `destinationId`/`locationId` references to curated destinations (display
  `destination`/`location` strings remain); `supply_activities` likewise stores
  optional `destinationId`/`startLocationId`/`endLocationId` references resolved
  through the destination reference adapter.
- MongoDB collection `supply_options` stores option masters across categories
  `stay_type`, `hotel_category`, `room_option`, `amenity`, `transport_kind`,
  `transport_driven_by`, and `activity_category`. Stays
  (`typeId`/`hotelCategoryId`/`roomOptionIds`/`amenityIds`), transports
  (`kindId`/`drivenById`), and activities (`categoryId`) reference them by id;
  custom amenities are created through `POST /api/v1/supply/stays/amenities`,
  and all categories are managed through `/api/v1/supply/options`.
- Sample data: `npm run seed:stays-sample` seeds all option masters and upserts
  12 stays for Himachal, Ladakh, Spiti, and Uttarakhand; seeds look up existing
  records by natural keys so re-runs preserve MongoDB `_id` values. Legacy name-based
  documents are rewritten into option ids by `npm run migrate:stays-options`,
  `npm run migrate:transports-options`, and
  `npm run migrate:activities-options`.
- Destination and location will become dropdowns backed by the future
  destination management system; until then they are strings with facet-driven
  filters.
- MongoDB collection `supply_transports` stores transport records with `name`,
  `kindId`, `drivenById`, `capacity`, `description`, and `photoUrl`.
  `npm run seed:transports-sample` upserts 6 sample transports.
- MongoDB collection `supply_activities` stores activity records with `name`,
  `destination`, `categoryId`, `startLocation`, `endLocation`,
  `durationMinutes` (`240` Half Day / `480` Full Day), `description`, and
  `photos`. `npm run seed:activities-sample` upserts 13 sample activities.
- Media gallery collections: `mediaFolders` (unique `nameKey`, optional
  description, `createdBy`) and `mediaAssets` (`folderId` indexed with
  `createdAt`, `mediaType` indexed with `createdAt`, unique storage `key`,
  `fileName`, `url`, `mimeType`, `mediaType` (`image`/`video`), `sizeBytes`,
  `width`, `height`, `durationSeconds`, `title`, `alt`, `destinationId` indexed,
  `tags`, `source`
  (`internal`/`vendor`), `createdBy`). Media type and MIME type are detected
  from magic bytes (JPEG/PNG/WebP/GIF images; MP4/WebM/QuickTime videos).
  Uploaded objects are stored through `MediaStoragePort`:
  `S3MediaStorageAdapter` in production (bucket/key layout
  `website-database-store/media-service/{name}-{folderId}/{imageName}-{assetId}.{ext}`;
  legacy `media/<folderId>/...`
  objects remain readable) or `LocalMediaStorageAdapter` under
  `MEDIA_LOCAL_DIR` in development when no S3 bucket is configured (served at
  `/api/v1/media/files/...`). When S3 is active, uploads use presigned direct
  PUT URLs (`MediaDirectUploadPort`; the backend verifies the uploaded object's
  leading bytes and size on completion); local development uses the multipart
  backend upload. Media routes and the frontend Media tab / picker require
  `media.manage`.
- Product catalogue collections: `products` (title, unique lowercase `slug`,
  `operatedBy`/`dmcName`/`productLink`, `visibility`, `lifecycle`
  (`draft`/`published`) with `publishedBy`/`publishedAt`, unique uppercase
  `productCodeKey`, `productType`, derived `departureMode`, `destinationIds`
  with `primaryDestinationId`, `startPoint`/`endPoint`, age/group ranges,
  `womenOnly`, `eventActivityId`, `audienceIds`, `themeIds`, `metaTitle`,
  `metaDescription`, `vibeTitle` (default `Is this trip for me?`), `packages`
  (canonical `budget`/`standard`/`premium` tier + editable website
  `displayName`), `itinerary` (shared `startEndType` + day-wise titles /
  overnight destination id (from the product's selected destinations) /
  description with independent ordered Budget, Standard, and Premium item lists
  mixing stays, transfers, activities, notes, meals), `inclusionExclusionFaq`
  (nullable `{ inclusions, exclusions, faqs }`: inclusion/exclusion sections
  with `sameForAll` + per-tier ordered `items` and `specialNotes`
  `{ heading, summary }`, and FAQ sections with `sameForAll` + per-tier ordered
  `{ question, answer }` lists; when `sameForAll` is true budget content is
  mirrored to standard/premium), `media` (nullable `{ desktop, mobile }`;
  each viewport has ordered image asset id `items` and a required `cover` of
  `single_image`, `image_carousel`, or `video` with `mediaIds`), `activityRatings`,
  `createdBy`/
  `updatedBy`), `product_audiences` (defaults Solo, Friends, Family, Couple),
  and `product_themes` (defaults Weekend Getaways, Adventure, Luxury, Culture,
  Festivals, Wellness, Romantic Escapes). Product option collections store
  unique case-insensitive `nameKey` and `sortOrder` and are lazily seeded on
  first list. Product APIs resolve destinations via `DestinationReferencePort`
  and event activities via `ActivityRepository`; all product routes and the
  frontend Product tab require `product.manage`.
- Photo URLs (stay photos, transport `photoUrl`, activity `photos`, and
  destination `images`) are still stored as strings; the media service supplies
  the gallery and URL chosen through the shared media picker dialog in these
  forms.
- MongoDB collection `users` stores internal users with `firstName`,
  `lastName`, `phoneCountryCode`, `phoneNumber`, unique lowercase `email`,
  `departmentId`, `designationId`, and nullable `googleId` linked on first
  Google SSO login. `npm run seed:users-sample` seeds default
  departments/designations, upserts sample users including
  `pratiyush@curiomiles.com` (Management / Founder), and grants the Founder
  designation all permissions; `npm run migrate:users-access` converts legacy
  name-based users to ids.
- MongoDB collections `departments` and `designations` store access-control
  masters (unique case-insensitive `nameKey`). `permission_rules` stores one
  `{ targetType, targetId, permissions[] }` rule per department or designation.
- Destination module collections:
  - `countries` — one record per imported country with ISO codes, capital,
    continent, currency, population, languages/language names, neighbours,
    timezone IDs, GeoNames ID, source file.
  - `geoPlaces` — imported GeoNames + internal places (`dataSource`), preserving
    `geonameId` (unique sparse; omitted for internal), feature class/code,
    country/admin1-4 codes and resolved admin names, coordinates, GeoJSON
    `location`, elevation, population, timezone, source modified date,
    provenance, verification status. Indexes cover unique GeoNames ID,
    country/feature class/code, country/admin codes, country+population, names,
    token array, 2dsphere `location`, source/status, and name sort.
  - `geoPlaceNames` — alternate/language-specific names referenced by
    `geoPlaceId`, unique sparse `alternateNameId`, normalized name/tokens and
    language flags; no huge alternate-name lists are embedded in places.
  - `geoPlaceRelations` — `{ fromPlaceId, toPlaceId, relationType, source }`
    administrative/hierarchy/related links, unique compound index and lookups
    from/to.
  - `geoFeatureClasses` / `geoFeatureCodes` — feature metadata imported from
    `featureCodes_en.txt`.
  - `destinationCategories` — internal taxonomy with unique `nameKey`, optional
    `parentId`, active flag, sort order.
  - `destinations` — curated records linked optionally to `geoPlaces`, with
    category/subcategory refs, location GeoJSON, tags/highlights/images,
    source type/external reference, workflow status, workflow actor/time
    fields, creator/updater audit fields. Indexes: unique
    `{nameKey,countryCode}`, category/status, status/country, 2dsphere location.
  - `importJobs` — streamed GeoNames import status/counters/stage/error log/
    retry parent; indexes on status/country/createdAt.
  - `auditLogs` — append-only actor/action/entity/summary/metadata records with
    entity and createdAt indexes.
- Geo import CLI: `npm run geo:import -- --country IN [--dry-run] [--data-dir PATH]`
  validates files, streams `IN.zip`/`alternateNamesV2.zip`/`hierarchy.zip` via
  `unzip -p` without loading complete files in memory, bulk-upserts in batches,
  preserves internal records, imports alternate names only for the imported
  country, and is idempotent. `GEONAMES_DATA_DIR` defaults to the local
  `../../../destination-service` folder. The same importer powers
  `/api/v1/admin/geo/imports` jobs asynchronously with progress/error logs.
- Destination RBAC extends `PERMISSION_KEYS` with `destination.read/create/update/
archive/verify/publish/category.manage/import.manage`; backend permission
  middleware returns `403 PERMISSION_DENIED` (checked via effective department +
  designation rule union). Frontend route/sidebar hiding remains complementary.
- Destination search fallback (no Atlas Search): anchored escaped prefix/token
  matches over indexed normalized names and alternate names, plus a bounded
  prefix+Levenshtein typo fallback. Deep arbitrary substring and Atlas-grade
  ranking/fuzzy semantics are not available without Atlas Search.
- Authentication is enforced by the backend: Google ID tokens are verified and
  exchanged for HS256 JWT access tokens; every `/api/v1` route except
  `POST /auth/google` requires a Bearer token. The API stores permission rules
  and resolves effective permissions via the union of department and
  designation rules; destination, media, and product routes enforce their keys
  with `createPermissionMiddleware`, while frontend route/sidebar visibility
  uses the same effective permissions.

## Testing

- Unit tests (`tests/unit/`) cover config and
  `Stay`/`Transport`/`Activity`/`User`/`Department`/`Designation`/
  `PermissionRule` entity validation without I/O.
- Integration tests (`tests/integration/`) use Supertest against `createApp`
  and an in-memory MongoDB (`mongodb-memory-server`) for auth, stays, transports,
  activities, supply options, users, and access control routes; `tests/support`
  provides a test JWT helper so requests include Bearer tokens.
- `tests/support/` is available for shared fakes/fixtures as features grow.

## Decisions

See [decisions/README.md](decisions/README.md). ADR-0001 records the Clean
Architecture layering decision, ADR-0002 records using MongoDB `_id` as the
sole primary identifier, ADR-0003 records the destination geo master/import/RBAC
decision, ADR-0004 records media gallery storage on S3 with backend-proxied
uploads (superseded by ADR-0005), and ADR-0005 records the video/metadata
support and direct S3 uploads for large media; ADR-0006 records the
`website-database-store/media-service/` key layout under the S3 bucket;
ADR-0007 records the product catalogue model, option collections, and stepper
shell; ADR-0008 records canonical package tiers with editable website labels;
ADR-0009 records the shared day-wise itinerary with per-tier content;
ADR-0010 records the stepper autosave and local draft persistence strategy;
ADR-0011 records the inclusion/exclusion/special-note/FAQ model, shared
`sameForAll` mirroring, and the fourth stepper step; ADR-0012 records the
desktop/mobile product media model, cover variants, and the fifth stepper step
(superseded for upload entry points by ADR-0013, which uses the Media Gallery
picker upload flow for product media); ADR-0014 records server-side publishing
checks, Save Draft, and the sixth Publish stepper screen; ADR-0015 records
optional draft package tiers and selected-tier-only authoring in Steps 3–4.
