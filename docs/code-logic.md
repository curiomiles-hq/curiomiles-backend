# Code Logic

How each module works.

## Configuration

### `src/infrastructure/config/env.ts`

- Schema: `NODE_ENV`, `PORT`, `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`,
  `LOG_LEVEL`.
- `loadEnv(source?)` parses with Zod and throws
  `Invalid environment configuration: ...` on invalid values; callers let the
  process fail fast. `MONGODB_URL` must start with `mongodb://` or
  `mongodb+srv://`; database names allow letters, numbers, `_`, and `-`.
- Tests: `tests/unit/config/env.test.ts`.

## Logging

### `src/infrastructure/logging/logger.ts`

- `createLogger(env)` builds a pino logger with `service: 'curiomiles-backend'`.
- Development uses `pino-pretty`; other environments emit JSON.

## Persistence

### `src/infrastructure/database/mongoose/connection.ts`

- `connectToDatabase({ url, name })` sets `strictQuery` and connects with
  `dbName`.
- `disconnectFromDatabase()` closes the connection for graceful shutdown.

## Stays supply catalogue

### Domain

- `src/domain/entities/stay.entity.ts`
  - Constants/types: `PHOTO_TAGS`, `STAY_STATUSES`, `StayProps`, `StayInput`,
    `StayPhoto`.
  - `Stay.create(input, id)`, `Stay.update(existingProps, input)`,
    `Stay.restore(props)`, `toProps()`.
  - `normalizeStayInput` trims strings, validates the optional location (max
    120 chars), requires non-empty `typeId` / `hotelCategoryId`, deduplicates
    `roomOptionIds` and `amenityIds` (ids up to 100 chars), validates star
    rating 1–5, requires at least one room option, validates map pin URL (empty
    or http(s)), validates each photo URL/tag, and validates vendor POC country
    code + number with `libphonenumber-js` (stored as national digits).
    Failures throw `DomainError` with `STAY_*` codes.
- `src/domain/entities/stay-option.entity.ts` — `StayOption` master record for
  categories `stay_type`, `hotel_category`, `room_option`, `amenity`; name 1–60
  chars, id required.
- `src/domain/repositories/stay.repository.ts` — `StayRepository` port
  (`list(query)`, `findById(id)`, `save(stay)`); `StayListQuery` carries
  pagination, `typeId`, `hotelCategoryId`, `roomOptionIds`, `amenityIds` and
  other filters; `StayListPage` returns items, total, and destination/location
  facets.
- `src/domain/repositories/stay-option.repository.ts` — `StayOptionRepository`
  (`listAll`, `listByCategory`, `findByIds`, `findByName`, `save`).

### Application

- `src/application/dtos/stay.dto.ts` — `StayDTO` (with `StayOptionRefDTO`
  objects for type/hotelCategory/roomOptions/amenities), `StayPhotoDTO`,
  `StayListMeta` (page, limit, total, totalPages, facets destinations/locations).
- `src/application/dtos/stay-option.dto.ts` — `StayOptionDTO`, `StayOptionsDTO`.
- `src/application/mappers/stay.mapper.ts` — `toStayDTO(stay, optionsById)`
  resolves option ids to `{ id, name }` references.
- `src/application/mappers/stay-option.mapper.ts` — `toStayOptionDTO`.
- `src/application/ports/id-generator.port.ts` — `IdGenerator`; implemented by
  `CryptoIdGenerator` (`randomUUID`) in `src/infrastructure/id/`.
- `src/application/services/stay-option-validator.ts` — `resolveStayOptions`
  loads referenced option ids and verifies each belongs to the right category
  (`STAY_TYPE_INVALID`, `STAY_HOTEL_CATEGORY_INVALID`,
  `STAY_ROOM_OPTION_INVALID`, `STAY_AMENITY_INVALID`), returning a map for DTO
  resolution.
- `src/application/use-cases/stays/list-stays.use-case.ts` — lists stays and
  options in parallel, maps DTOs with resolved names, computes `totalPages` and
  sorted destination/location facets.
- `src/application/use-cases/stays/create-stay.use-case.ts` — `Stay.create` with
  generated id, validates option ids via `resolveStayOptions`, saves, returns
  DTO.
- `src/application/use-cases/stays/update-stay.use-case.ts` — loads stay
  (`STAY_NOT_FOUND` if missing), `Stay.update`, validates option ids, saves,
  returns DTO.
- `src/application/use-cases/stays/list-stay-options.use-case.ts` — groups
  `supply_options` into types, hotelCategories, roomOptions, amenities.
- `src/application/use-cases/stays/create-amenity.use-case.ts` — trims name
  (1–60 chars, `STAY_AMENITY_INVALID` on failure); returns case-insensitive
  existing amenity or creates a new `amenity` option and saves it.

### Infrastructure

- `src/infrastructure/database/mongoose/models/stay.model.ts` — collection
  `supply_stays`; stores `typeId`, `hotelCategoryId`, `roomOptionIds`,
  `amenityIds`, embedded `photos` (`_id: false`), location, vendor fields;
  timestamps enabled.
- `src/infrastructure/database/mongoose/models/stay-option.model.ts` —
  collection `supply_options`; fields `id`, `category`, `name`, `nameKey`;
  unique index on `{ category, nameKey }`.
- `src/infrastructure/database/mongoose/mappers/stay.mapper.ts` — restores a
  domain `Stay` from a record (nullable `alt`, optional arrays and fields).
- `src/infrastructure/database/mongoose/mappers/stay-option.mapper.ts` —
  restores `StayOption`.
- `src/infrastructure/database/mongoose/repositories/mongoose-stay.repository.ts`
  - `list(query)` filters by `q` (escaped case-insensitive name regex),
    destination, location, `typeId`, `hotelCategoryId`, star rating, status,
    `roomOptionIds`/`amenityIds` (`$in`), sorts by `{ name: 1, id: 1 }`,
    applies skip/limit, and computes total plus destination/location facets.
  - `findById(id)`; `save(stay)` upserts by `id`.
- `src/infrastructure/database/mongoose/repositories/mongoose-stay-option.repository.ts`
  — lists/sorts options, finds by ids, case-insensitive `findByName` via
  `nameKey`, and upserts by `id`.

### Presentation

- `src/presentation/http/schemas/stay.schemas.ts`
  - `stayBodySchema` validates create/update payloads (Zod): option id fields,
    star rating, http(s) URL checks, photo tags/limits, vendor phone fields.
  - `listStaysQuerySchema` defaults `page=1`, `limit=9`; query filters use
    `typeId`, `hotelCategoryId`, `roomOptionIds`, `amenityIds` (repeatable or
    comma-separated) plus `q`, destination, location, starRating, status.
  - `createAmenityBodySchema` validates custom amenity names.
  - `stayIdParamSchema` validates `:id`.
- `src/presentation/http/controllers/stay.controller.ts` — `list` (`GET` →
  `{ data, meta }`), `create` (`POST` → `201 { data }`), `update`
  (`PATCH /:id` → `200 { data }`), `listOptions` (`GET /options` → `{ data }`),
  `createAmenity` (`POST /amenities` → `201 { data }`).
- `src/presentation/http/routes/stay.routes.ts` — `GET /`, `POST /`,
  `GET /options`, `POST /amenities`, `PATCH /:id`.
- `src/presentation/http/routes/api.routes.ts` — mounts stays at
  `/supply/stays` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseStayRepository`,
  `MongooseStayOptionRepository`, `CryptoIdGenerator`, stay and option use
  cases, and `StayController`.
- `src/main/stay-option-seed.ts` — standard option seeds (types, hotel
  categories, room options, amenities) and `ensureStayOption` helper.
- `src/main/seed-stays-sample.ts` (`npm run seed:stays-sample`) — seeds option
  masters (preserving existing ids by name) and upserts 12 sample stays with
  option ids, then disconnects.
- `src/main/migrate-stays-to-option-ids.ts` (`npm run migrate:stays-options`) —
  migrates legacy stays that stored names (`type`, `hotelCategory`,
  `roomOptions`, `amenities`) by creating/looking up options (including custom
  amenities) and rewriting the stay to id fields.

## Transport supply catalogue

### Domain

- `src/domain/entities/transport.entity.ts` — `TRANSPORT_KINDS`
  (`Group Vehicle`, `Car`, `Bike`), `TRANSPORT_DRIVEN_BY` (`Driver`, `Self`),
  `TransportProps`/`TransportInput`, and `Transport` with `create`, `update`,
  `restore`, `id`, and `toProps`. `normalizeTransportInput` trims name,
  description, and photo URL, validates name (2–120), kind, driven-by, integer
  capacity (1–1000), description (max 1000), and optional photo URL (max 500,
  empty or http(s)), throwing `DomainError` with `TRANSPORT_*` codes.
- `src/domain/repositories/transport.repository.ts` — `TransportListQuery`
  (`page`, `limit`, `q?`, `kind?`, `drivenBy?`), `TransportListPage`
  (`items`, `total`), and `TransportRepository` (`list`, `findById`, `save`).

### Application

- `src/application/dtos/transport.dto.ts` — `TransportDTO` and
  `TransportListMeta` (`page`, `limit`, `total`, `totalPages`).
- `src/application/mappers/transport.mapper.ts` — `toTransportDTO`.
- `src/application/use-cases/transports/list-transports.use-case.ts` — lists via
  repository and computes `totalPages`.
- `src/application/use-cases/transports/create-transport.use-case.ts` — creates
  with `Transport.create(input, ids.generate())`, saves, returns DTO.
- `src/application/use-cases/transports/update-transport.use-case.ts` — loads
  existing (throws `NotFoundError('Transport not found.', 'TRANSPORT_NOT_FOUND')`),
  updates keeping the id, saves, returns DTO.

### Infrastructure

- `src/infrastructure/database/mongoose/models/transport.model.ts` — collection
  `supply_transports`; `id` unique, `kind` and `drivenBy` indexed, timestamps.
- `src/infrastructure/database/mongoose/mappers/transport.mapper.ts` — restores
  `Transport` from `TransportRecord`, defaulting optional description/photo.
- `src/infrastructure/database/mongoose/repositories/mongoose-transport.repository.ts`
  — `list` filters `q` (escaped case-insensitive name regex), `kind`,
  `drivenBy`; sorts `{ name: 1, id: 1 }`; applies skip/limit and returns total.
  `findById`; `save` upserts by `id`.

### Presentation

- `src/presentation/http/schemas/transport.schemas.ts` — `transportBodySchema`
  (Zod for name, kind, drivenBy, capacity, description, photoUrl),
  `transportIdParamSchema`, and `listTransportsQuerySchema` (`page` default 1,
  `limit` default 9, `q`, `kind`, `drivenBy`).
- `src/presentation/http/controllers/transport.controller.ts` — `list`
  (`{ data, meta }`), `create` (`201 { data }`), `update` (`200 { data }`).
- `src/presentation/http/routes/transport.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id`.
- `src/presentation/http/routes/api.routes.ts` — mounts transports at
  `/supply/transports` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseTransportRepository`, transport
  use cases, and `TransportController`.
- `src/main/seed-transports-sample.ts` (`npm run seed:transports-sample`) —
  upserts 6 sample transports (group vehicles, cars, bikes) and disconnects.

## Activities supply catalogue

### Domain

- `src/domain/entities/activity.entity.ts` — `ACTIVITY_CATEGORIES`
  (`Sightseeing`, `Excursion`, `Adventure`, `Experience`, `Culture`, `Food`,
  `Nightlife`, `Theme Park`, `Trek`, `Wildlife`, `Wellness`),
  `ACTIVITY_DURATIONS` (`240`, `480`), `ActivityProps`/`ActivityInput`, and
  `Activity` with `create`, `update`, `restore`, `id`, `toProps`.
  `normalizeActivityInput` trims fields and photo URLs, validates name
  (2–120), destination (1–80), category, start/end location (1–120),
  `durationMinutes` (240 or 480), description (max 1000), and photos (array max
  20, each http(s) URL max 500), throwing `DomainError` with `ACTIVITY_*`
  codes.
- `src/domain/repositories/activity.repository.ts` — `ActivityListQuery`
  (`page`, `limit`, `q?`, `destination?`, `category?`, `durationMinutes?`),
  `ActivityFacets` (`destinations`), `ActivityListPage`
  (`items`, `total`, `facets`), and `ActivityRepository` (`list`, `findById`,
  `save`).

### Application

- `src/application/dtos/activity.dto.ts` — `ActivityDTO`, facets, and
  `ActivityListMeta` (`page`, `limit`, `total`, `totalPages`, `facets`).
- `src/application/mappers/activity.mapper.ts` — `toActivityDTO`.
- `src/application/use-cases/activities/list-activities.use-case.ts` — lists
  via repository, sorts destination facets, computes `totalPages`.
- `src/application/use-cases/activities/create-activity.use-case.ts` — creates
  with `Activity.create(input, ids.generate())`, saves, returns DTO.
- `src/application/use-cases/activities/update-activity.use-case.ts` — loads
  existing (throws `NotFoundError('Activity not found.', 'ACTIVITY_NOT_FOUND')`),
  updates keeping the id, saves, returns DTO.

### Infrastructure

- `src/infrastructure/database/mongoose/models/activity.model.ts` — collection
  `supply_activities`; `id` unique, `destination`/`category`/`durationMinutes`
  indexed, `photos` string array, timestamps.
- `src/infrastructure/database/mongoose/mappers/activity.mapper.ts` — restores
  `Activity` from `ActivityRecord`, defaulting optional description/photos.
- `src/infrastructure/database/mongoose/repositories/mongoose-activity.repository.ts`
  — `list` filters `q` (escaped case-insensitive name regex), destination,
  category, `durationMinutes`; sorts `{ name: 1, id: 1 }`; applies skip/limit
  and returns total plus distinct destination facets. `findById`; `save`
  upserts by `id`.

### Presentation

- `src/presentation/http/schemas/activity.schemas.ts` — `activityBodySchema`
  (Zod for name, destination, category, start/end location, durationMinutes,
  description, photos), `activityIdParamSchema`, and
  `listActivitiesQuerySchema` (`page` default 1, `limit` default 9, `q`,
  `destination`, `category`, `durationMinutes`).
- `src/presentation/http/controllers/activity.controller.ts` — `list`
  (`{ data, meta }`), `create` (`201 { data }`), `update` (`200 { data }`).
- `src/presentation/http/routes/activity.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id`.
- `src/presentation/http/routes/api.routes.ts` — mounts activities at
  `/supply/activities` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseActivityRepository`, activity
  use cases, and `ActivityController`.
- `src/main/seed-activities-sample.ts` (`npm run seed:activities-sample`) —
  upserts sample activities across destinations and categories and disconnects.

## HTTP application

### `src/main/app.ts`

- `createApp({ env, logger, container, beforeApiRoutes? })` applies middleware in
  order: helmet → CORS → JSON body parser (1 MB) → pino-http → `/health` →
  optional `beforeApiRoutes` at `/api/v1` → `/api/v1` router → 404 → error
  handler.
- `CORS_ORIGIN` accepts `*` or a comma-separated origin list.
- The Helmet default import is cast to a middleware factory because its hybrid
  CJS/ESM declarations can resolve differently across build toolchains.
- Exported separately from the server so tests can run without listening.

### `src/main/server.ts`

- Optionally loads `.env`, validates env, creates logger, connects MongoDB,
  builds container/app, and listens on `PORT`.
- Graceful shutdown on `SIGINT`/`SIGTERM`: closes the HTTP server, disconnects
  MongoDB, exits 0; force-exits after 10 seconds.
- Startup failures log to stderr and exit 1.

### `src/server.ts`

- Vercel serverless entrypoint; must keep its name and its direct `express`
  import for Vercel detection.
- Creates an Express app and mounts the app from `createApp`; never calls
  `listen`.
- Lazily connects to MongoDB with one cached, retryable promise per warm
  instance; `beforeApiRoutes` awaits it before `/api/v1` requests. `/health`
  does not wait for the database.

### `src/presentation/http/middlewares/error-handler.middleware.ts`

- Maps `ZodError` → 400 `VALIDATION_ERROR` with issue details.
- Maps `DomainError` / `ValidationError` → 400, `NotFoundError` → 404,
  `AuthenticationError` → 401, `ForbiddenError` → 403, `ConflictError` → 409,
  `ServiceUnavailableError` → 503, using the error's `code` and `message`.
- Logs unexpected errors and returns 500 `INTERNAL_SERVER_ERROR` without
  leaking internals. Delegates to Express if headers were already sent.

### `src/presentation/http/middlewares/not-found.middleware.ts`

- Returns 404 `{ error: { code: 'ROUTE_NOT_FOUND', message } }`.

## Errors

- `src/domain/errors/domain.error.ts` — `DomainError(message, code)` for broken
  business rules; transport-agnostic.
- `src/application/errors/application.error.ts` — `ApplicationError` subclasses
  (`NotFoundError`, `ConflictError`, `ValidationError`, `AuthenticationError`,
  `ForbiddenError`, `ServiceUnavailableError`) mapped by the error handler.

## Tests

- `tests/unit/config/env.test.ts` — env defaults and invalid URL rejection.
- `tests/unit/domain/stay.entity.test.ts` — normalization, validation codes, id
  preservation on update.
- `tests/unit/domain/transport.entity.test.ts` — normalization, optional
  description/photo, validation codes, id preservation on update.
- `tests/unit/domain/activity.entity.test.ts` — normalization of fields/photos,
  minute duration validation, validation codes, id preservation on update.
- `tests/integration/app.test.ts` — `/health` 200 and JSON 404.
- `tests/integration/stays.routes.test.ts` — options/custom-amenity endpoints,
  create/list/pagination/filtering by option ids, facets, update, 404 unknown
  id, invalid option ids, and validation failures against in-memory MongoDB.
- `tests/integration/transports.routes.test.ts` — create/list/pagination,
  filters (`q`, `kind`, `drivenBy`), update, 404 unknown id, and validation
  failures against in-memory MongoDB.
- `tests/integration/activities.routes.test.ts` — create/list/pagination,
  destination facets, filters (`q`, destination, category, durationMinutes),
  update, 404 unknown id, and validation failures against in-memory MongoDB.
