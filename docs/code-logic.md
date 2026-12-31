# Code Logic

How each module works.

## Configuration

### `src/infrastructure/config/env.ts`

- Schema: `NODE_ENV`, `PORT`, `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`,
  `LOG_LEVEL`, JWT/Google SSO settings, `GEONAMES_DATA_DIR`, and media storage
  settings (`MEDIA_STORAGE_DRIVER`, `MEDIA_LOCAL_DIR`,
  `MEDIA_LOCAL_PUBLIC_BASE_URL`, `MEDIA_MAX_UPLOAD_MB`,
  `MEDIA_MAX_VIDEO_UPLOAD_MB`, `MEDIA_UPLOAD_URL_EXPIRES_IN_SECONDS`,
  `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
  `AWS_SESSION_TOKEN`, `AWS_S3_ENDPOINT`, `AWS_S3_PUBLIC_BASE_URL`,
  `AWS_S3_FORCE_PATH_STYLE`).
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

### `src/infrastructure/database/mongoose/object-id.ts`

- `MongooseId` is `Types.ObjectId`; `toIdString(value)` serializes an ObjectId
  (or string) to its 24-character hex `_id` string, used by all mappers to
  populate domain `id`.
- `parseObjectId(value)` validates the 24-hex form and returns a
  `Types.ObjectId` (or `null`). Repositories use it for lookups/updates/deletes,
  so malformed or legacy non-ObjectId path ids behave as missing (`null` /
  no-op) and map to `*_NOT_FOUND` responses.
- All Mongoose models omit a custom `id` field; MongoDB's default `_id` is the
  sole primary identifier. Entities created in the domain have `id: ''`; after
  `save`, the repository maps the generated `_id` back to the entity `id`.

## Identifier migration

- `src/main/migrate-ids-to-mongodb-ids.ts` (`npm run migrate:mongodb-ids`) —
  raw-collection migration for databases created before MongoDB `_id` defaults.
  It drops legacy `id_1` indexes, builds legacy `id` → `_id.toString()` maps for
  `supply_options`, `departments`, and `designations` (plus name maps for legacy
  name-based references), unsets the legacy `id` field from every collection,
  and rewrites stay option refs, transport refs, activity category ref, user
  department/designation ids, and permission rule target ids. Missing mappings
  keep existing values, so the script is idempotent and reports counts. Existing
  JWTs whose subject is a legacy user id become inactive (`ACCOUNT_INACTIVE`)
  and require a fresh Google login.
- All seed/ensure helpers create entities without ids and look up existing
  documents by natural keys (`category`+`nameKey`, `nameKey`, `email`, sample
  `name`), preserving MongoDB `_id` values on re-run; `seed-users-sample`
  preserves existing `googleId` links.

## Stays supply catalogue

### Domain

- `src/domain/entities/stay.entity.ts`
  - Constants/types: `PHOTO_TAGS`, `STAY_STATUSES`, `StayProps`, `StayInput`,
    `StayPhoto`.
  - `Stay.create(input)` (leaves `id` empty until persistence),
    `Stay.update(existingProps, input)` (keeps the existing id),
    `Stay.restore(props)`, `toProps()`.
  - `normalizeStayInput` trims strings, validates the optional location (max
    120 chars), requires non-empty `typeId` / `hotelCategoryId`, deduplicates
    `roomOptionIds` and `amenityIds` (ids up to 100 chars), validates star
    rating 1–5, requires at least one room option, validates map pin URL (empty
    or http(s)), validates each photo URL/tag, and validates vendor POC country
    code + number with `libphonenumber-js` (stored as national digits).
    Failures throw `DomainError` with `STAY_*` codes.
- `src/domain/entities/supply-option.entity.ts` — `SUPPLY_OPTION_CATEGORIES`
  (`stay_type`, `hotel_category`, `room_option`, `amenity`, `transport_kind`,
  `transport_driven_by`, `activity_category`) and `SupplyOption` master record
  with `create(input)`, `rename(existing, name)`, `restore`, getters, and
  `toProps()`. Name 1–60 chars; new entities start with empty `id` until the
  repository assigns MongoDB `_id`; failures use `SUPPLY_OPTION_*` codes.
- `src/domain/repositories/stay.repository.ts` — `StayRepository` port
  (`list(query)`, `findById(id)`, `save(stay)`); `StayListQuery` carries
  pagination, `typeId`, `hotelCategoryId`, `roomOptionIds`, `amenityIds` and
  other filters; `StayListPage` returns items, total, and destination/location
  facets.
- `src/domain/repositories/supply-option.repository.ts` — `SupplyOptionRepository`
  (`listAll`, `listByCategory`, `findById`, `findByIds`, `findByName`, `save`,
  `isInUse`, `remove`).

### Application

- `src/application/dtos/stay.dto.ts` — `StayDTO` (with `SupplyOptionRefDTO`
  objects for type/hotelCategory/roomOptions/amenities), `StayPhotoDTO`,
  `StayListMeta` (page, limit, total, totalPages, facets destinations/locations).
- `src/application/dtos/supply-option.dto.ts` — `SupplyOptionRefDTO`
  (`{ id, name }`), `SupplyOptionDTO` (`{ id, category, name }`),
  `StayOptionsDTO` (stay groups), and `SupplyOptionsDTO` (all seven groups).
- `src/application/mappers/stay.mapper.ts` — `toStayDTO(stay, optionsById)`
  resolves option ids to `{ id, name }` references.
- `src/application/mappers/supply-option.mapper.ts` — `toSupplyOptionDTO` and
  `toSupplyOptionRefDTO`.
- `src/application/services/supply-option-validator.ts` — shared
  `resolveReferences` plus `resolveStayOptions`, `resolveTransportOptions`, and
  `resolveActivityOptions`; loads referenced option ids and verifies each
  belongs to the right category (`STAY_TYPE_INVALID`,
  `STAY_HOTEL_CATEGORY_INVALID`, `STAY_ROOM_OPTION_INVALID`,
  `STAY_AMENITY_INVALID`, `TRANSPORT_KIND_INVALID`,
  `TRANSPORT_DRIVEN_BY_INVALID`, `ACTIVITY_CATEGORY_INVALID`), returning a map
  for DTO resolution.
- `src/application/use-cases/stays/list-stays.use-case.ts` — lists stays and
  options in parallel, maps DTOs with resolved names, computes `totalPages` and
  sorted destination/location facets.
- `src/application/use-cases/stays/create-stay.use-case.ts` — resolves optional
  `destinationId`/`locationId` via `DestinationReferencePort`
  (`STAY_DESTINATION_INVALID`/`STAY_LOCATION_INVALID`), uses attached destination
  names for display strings, then `Stay.create` without a custom id (Mongo
  assigns `_id` on save), validates option ids via `resolveStayOptions`, saves,
  returns DTO whose `id` is the generated ObjectId string.
- `src/application/use-cases/stays/update-stay.use-case.ts` — loads stay
  (`STAY_NOT_FOUND` if missing), resolves explicitly provided destination/location
  IDs (undefined ids preserve existing links), `Stay.update` keeps the id,
  validates option ids, saves, returns DTO.
- `src/application/use-cases/stays/list-stay-options.use-case.ts` — groups
  `supply_options` into types, hotelCategories, roomOptions, amenities.
- `src/application/use-cases/stays/create-amenity.use-case.ts` — trims name
  (1–60 chars, `STAY_AMENITY_INVALID` on failure); returns case-insensitive
  existing amenity or creates a new `amenity` option (Mongo default `_id`) and
  saves it.

### Infrastructure

- `src/infrastructure/database/mongoose/models/stay.model.ts` — collection
  `supply_stays`; stores `typeId`, `hotelCategoryId`, `roomOptionIds`,
  `amenityIds`, embedded `photos` (`_id: false`), location, vendor fields;
  timestamps enabled.
- `src/infrastructure/database/mongoose/models/supply-option.model.ts` —
  collection `supply_options`; fields `category`, `name`, `nameKey` (Mongo
  default `_id`); unique index on `{ category, nameKey }`.
- `src/infrastructure/database/mongoose/mappers/stay.mapper.ts` — restores a
  domain `Stay` from a record using `record._id` as `id` (nullable `alt`,
  optional arrays and fields).
- `src/infrastructure/database/mongoose/mappers/supply-option.mapper.ts` —
  restores `SupplyOption`.
- `src/infrastructure/database/mongoose/repositories/mongoose-stay.repository.ts`
  - `list(query)` filters by `q` (escaped case-insensitive name regex),
    destination, location, `typeId`, `hotelCategoryId`, star rating, status,
    `roomOptionIds`/`amenityIds` (`$in`), sorts by `{ name: 1, _id: 1 }`,
    applies skip/limit, and computes total plus destination/location facets.
  - `findById(id)` parses ObjectId (invalid → `null`); `save(stay)` inserts via
    `Model.create(fields)` with MongoDB's default `_id` when `entity.id` is
    empty, otherwise updates the existing document by parsed `_id` and returns
    the entity with `id = _id.toString()`.
- `src/infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.ts`
  — lists/sorts options, `findById`, finds by ids (parsed ObjectIds), case-insensitive
  `findByName` via `nameKey`, inserts with Mongo default `_id` when `id` is empty
  or updates by ObjectId, checks `isInUse` across `supply_stays` (`typeId`,
  `hotelCategoryId`, `roomOptionIds`, `amenityIds`), `supply_transports`
  (`kindId`, `drivenById`), and `supply_activities` (`categoryId`), and removes
  by ObjectId.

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
  `MongooseSupplyOptionRepository`, stay and option use cases, and
  `StayController` (no id generator adapter).
- `src/main/supply-option-seed.ts` — `SUPPLY_OPTION_SEEDS` for all seven
  categories (stay types, hotel categories, room options, amenities, transport
  kinds, transport driven-by options, activity categories), `seedSupplyOptions`
  (looking up existing records by `category`/`nameKey` so Mongo `_id` values are
  preserved), `ensureSupplyOption`, and `supplyOptionKey`.
- `src/main/seed-stays-sample.ts` (`npm run seed:stays-sample`) — seeds option
  masters and upserts 12 sample stays with option `_id` references; existing
  stays are matched by name so Mongo `_id` values are preserved; then
  disconnects.
- `src/main/migrate-stays-to-option-ids.ts` (`npm run migrate:stays-options`) —
  migrates legacy stays that stored names (`type`, `hotelCategory`,
  `roomOptions`, `amenities`) by creating/looking up options (including custom
  amenities) and rewriting the stay to Mongo `_id` reference fields.

## Supply options management

- `src/application/use-cases/supply-options/list-supply-options.use-case.ts` —
  groups all options into `SupplyOptionsDTO` (`stayTypes`, `hotelCategories`,
  `roomOptions`, `amenities`, `transportKinds`, `transportDrivenBy`,
  `activityCategories`).
- `src/application/use-cases/supply-options/create-supply-option.use-case.ts` —
  builds `SupplyOption` without a custom id, rejects duplicate name in the same
  category (`ConflictError`, `SUPPLY_OPTION_NAME_TAKEN`), saves (Mongo assigns
  `_id`) and returns `SupplyOptionDTO`.
- `src/application/use-cases/supply-options/update-supply-option.use-case.ts` —
  loads option (`SUPPLY_OPTION_NOT_FOUND`), renames via
  `SupplyOption.rename`, rejects duplicates (`SUPPLY_OPTION_NAME_TAKEN`), saves.
- `src/application/use-cases/supply-options/delete-supply-option.use-case.ts` —
  loads option (`SUPPLY_OPTION_NOT_FOUND`), refuses when `isInUse`
  (`ConflictError`, `SUPPLY_OPTION_IN_USE`), removes and returns `{ id }`.
- `src/presentation/http/schemas/supply-option.schemas.ts` — create body
  (`category` enum + `name` 1–60), update body (`name` 1–60), id param.
- `src/presentation/http/controllers/supply-option.controller.ts` — `list`,
  `create` (`201`), `update` (`200`), `remove` (`DELETE` → `200 { data: { id } }`).
- `src/presentation/http/routes/supply-option.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id`, `DELETE /:id` mounted at `/supply/options`.

## Transport supply catalogue

### Domain

- `src/domain/entities/transport.entity.ts` — `TransportProps`/`TransportInput`
  (`kindId`, `drivenById` option ids), and `Transport` with `create`, `update`,
  `restore`, `id`, and `toProps`. `normalizeTransportInput` trims name,
  description, and photo URL, validates name (2–120), non-empty kindId and
  drivenById (max 100), integer capacity (1–1000), description (max 1000), and
  optional photo URL (max 500, empty or http(s)), throwing `DomainError` with
  `TRANSPORT_*` codes.
- `src/domain/repositories/transport.repository.ts` — `TransportListQuery`
  (`page`, `limit`, `q?`, `kindId?`, `drivenById?`), `TransportListPage`
  (`items`, `total`), and `TransportRepository` (`list`, `findById`, `save`).

### Application

- `src/application/dtos/transport.dto.ts` — `TransportDTO` (with
  `SupplyOptionRefDTO` for `kind`/`drivenBy`) and `TransportListMeta`.
- `src/application/mappers/transport.mapper.ts` — `toTransportDTO(transport,
optionsById)` resolves kind/drivenBy ids to `{ id, name }`.
- `src/application/use-cases/transports/list-transports.use-case.ts` — lists
  transports and options in parallel, maps DTOs, computes `totalPages`.
- `src/application/use-cases/transports/create-transport.use-case.ts` — creates
  without a custom id (Mongo assigns `_id`), validates option ids via
  `resolveTransportOptions`, saves.
- `src/application/use-cases/transports/update-transport.use-case.ts` — loads
  existing (`TRANSPORT_NOT_FOUND`), updates keeping the id, validates option
  ids, saves, returns DTO.

### Infrastructure

- `src/infrastructure/database/mongoose/models/transport.model.ts` — collection
  `supply_transports`; Mongo default `_id`, `kindId` and `drivenById` indexed,
  timestamps.
- `src/infrastructure/database/mongoose/mappers/transport.mapper.ts` — restores
  `Transport` from `TransportRecord`, defaulting optional description/photo.
- `src/infrastructure/database/mongoose/repositories/mongoose-transport.repository.ts`
  — `list` filters `q` (escaped case-insensitive name regex), `kindId`,
  `drivenById`; sorts `{ name: 1, _id: 1 }`; applies skip/limit and returns
  total. `findById` parses ObjectId (invalid → `null`); `save` creates with
  Mongo default `_id` or updates by ObjectId.

### Presentation

- `src/presentation/http/schemas/transport.schemas.ts` — `transportBodySchema`
  (Zod for name, kindId, drivenById, capacity, description, photoUrl),
  `transportIdParamSchema`, and `listTransportsQuerySchema` (`page` default 1,
  `limit` default 9, `q`, `kindId`, `drivenById`).
- `src/presentation/http/controllers/transport.controller.ts` — `list`
  (`{ data, meta }`), `create` (`201 { data }`), `update` (`200 { data }`).
- `src/presentation/http/routes/transport.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id`.
- `src/presentation/http/routes/api.routes.ts` — mounts transports at
  `/supply/transports` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseTransportRepository` and
  transport use cases wired to `MongooseSupplyOptionRepository`.
- `src/main/seed-transports-sample.ts` (`npm run seed:transports-sample`) —
  seeds all option masters, maps sample kinds/driven-by values to option `_id`s,
  upserts 6 sample transports (matched by name so Mongo `_id` is preserved) and
  disconnects.
- `src/main/migrate-transports-to-option-ids.ts`
  (`npm run migrate:transports-options`) — converts legacy `kind`/`drivenBy`
  strings into `kindId`/`drivenById` option ids.

## Activities supply catalogue

### Domain

- `src/domain/entities/activity.entity.ts` — `ACTIVITY_DURATIONS` (`240`, `480`),
  `ActivityProps`/`ActivityInput` (`categoryId` option id), and `Activity` with
  `create`, `update`, `restore`, `id`, `toProps`. `normalizeActivityInput` trims
  fields and photo URLs, validates name (2–120), destination (1–80), non-empty
  categoryId (max 100), start/end location (1–120), `durationMinutes` (240 or
  480), description (max 1000), and photos (array max 20, each http(s) URL max
  500), throwing `DomainError` with `ACTIVITY_*` codes.
- `src/domain/repositories/activity.repository.ts` — `ActivityListQuery`
  (`page`, `limit`, `q?`, `destination?`, `categoryId?`, `durationMinutes?`),
  `ActivityFacets` (`destinations`), `ActivityListPage`
  (`items`, `total`, `facets`), and `ActivityRepository` (`list`, `findById`,
  `save`).

### Application

- `src/application/dtos/activity.dto.ts` — `ActivityDTO` (with
  `SupplyOptionRefDTO` for `category`), facets, and `ActivityListMeta`.
- `src/application/mappers/activity.mapper.ts` — `toActivityDTO(activity,
optionsById)` resolves category id to `{ id, name }`.
- `src/application/use-cases/activities/list-activities.use-case.ts` — lists
  activities and options in parallel, maps DTOs, sorts destination facets,
  computes `totalPages`.
- `src/application/use-cases/activities/create-activity.use-case.ts` — resolves
  optional `destinationId`/`startLocationId`/`endLocationId` via
  `DestinationReferencePort` (corresponding `ACTIVITY_*_INVALID` codes), syncs
  names, creates without a custom id (Mongo assigns `_id`), validates category
  id via `resolveActivityOptions`, saves.
- `src/application/use-cases/activities/update-activity.use-case.ts` — loads
  existing (`ACTIVITY_NOT_FOUND`), resolves explicit destination/start/end IDs
  (undefined preserves existing links), updates keeping the id, validates
  category id, saves, returns DTO.

### Infrastructure

- `src/infrastructure/database/mongoose/models/activity.model.ts` — collection
  `supply_activities`; Mongo default `_id`,
  `destination`/`categoryId`/`durationMinutes` indexed, `photos` string array,
  timestamps.
- `src/infrastructure/database/mongoose/mappers/activity.mapper.ts` — restores
  `Activity` from `ActivityRecord`, defaulting optional description/photos.
- `src/infrastructure/database/mongoose/repositories/mongoose-activity.repository.ts`
  — `list` filters `q` (escaped case-insensitive name regex), destination,
  `categoryId`, `durationMinutes`; sorts `{ name: 1, _id: 1 }`; applies
  skip/limit and returns total plus distinct destination facets. `findById`
  parses ObjectId (invalid → `null`); `save` creates with Mongo default `_id`
  or updates by ObjectId.

### Presentation

- `src/presentation/http/schemas/activity.schemas.ts` — `activityBodySchema`
  (Zod for name, destination, categoryId, start/end location, durationMinutes,
  description, photos), `activityIdParamSchema`, and
  `listActivitiesQuerySchema` (`page` default 1, `limit` default 9, `q`,
  `destination`, `categoryId`, `durationMinutes`).
- `src/presentation/http/controllers/activity.controller.ts` — `list`
  (`{ data, meta }`), `create` (`201 { data }`), `update` (`200 { data }`).
- `src/presentation/http/routes/activity.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id`.
- `src/presentation/http/routes/api.routes.ts` — mounts activities at
  `/supply/activities` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseActivityRepository` and
  activity use cases wired to `MongooseSupplyOptionRepository`.
- `src/main/seed-activities-sample.ts` (`npm run seed:activities-sample`) —
  seeds all option masters, maps sample categories to option `_id`s, upserts
  sample activities (matched by name so Mongo `_id` is preserved) and
  disconnects.
- `src/main/migrate-activities-to-option-ids.ts`
  (`npm run migrate:activities-options`) — converts legacy `category` strings
  into `categoryId` option ids.

## Users

### Domain

- `src/domain/entities/user.entity.ts` — `UserProps`/`UserInput` (`departmentId`,
  `designationId`; `googleId` is internal and not part of create/update input),
  and `User` with `create(input)` (empty `id` until persistence),
  `update(existing, input)` (keeps id), `linkGoogleAccount(googleId)`,
  `restore(props)`, `id`, `googleId`, and `toProps()`. `normalizeUserInput` trims first/last name (1–60), lowercases
  email and validates it (max 254), validates `phoneCountryCode` (`+` + 1–4
  digits), validates `phoneNumber` with `libphonenumber-js` (stored as national
  digits), and requires non-empty department/designation ids, throwing
  `DomainError` with `USER_*` codes. `linkGoogleAccount` sets `googleId` once
  (`GOOGLE_ID_INVALID`, `GOOGLE_ACCOUNT_MISMATCH`); updates preserve it.
- `src/domain/repositories/user.repository.ts` — `UserListQuery` (`page`,
  `limit`, `q?`, `departmentId?`, `designationId?`), `UserListPage`
  (`items`, `total`), and `UserRepository` (`list`, `findById`, `findByEmail`,
  `save`).

### Application

- `src/application/dtos/user.dto.ts` — `UserDTO` (department/designation as
  `NamedRefDTO`) and `UserListMeta` (`page`, `limit`, `total`, `totalPages`).
- `src/application/mappers/user.mapper.ts` — `toUserDTO(user, department,
designation)`.
- `src/application/services/user-reference-validator.ts` —
  `resolveUserReferences` loads department/designation ids and throws
  `ValidationError` (`USER_DEPARTMENT_INVALID`, `USER_DESIGNATION_INVALID`)
  when missing.
- `src/application/use-cases/users/list-users.use-case.ts` — lists users,
  departments, and designations, resolves names into refs, computes
  `totalPages`.
- `src/application/use-cases/users/create-user.use-case.ts` — creates without a
  custom id (Mongo assigns `_id`), resolves references, checks existing email
  (`ConflictError`, `USER_EMAIL_TAKEN`), saves and returns DTO with resolved
  refs.
- `src/application/use-cases/users/update-user.use-case.ts` — loads existing
  (`USER_NOT_FOUND`), updates keeping the id, resolves references, checks
  duplicate email excluding self (`USER_EMAIL_TAKEN`), saves and returns DTO.

### Infrastructure

- `src/infrastructure/database/mongoose/models/user.model.ts` — collection
  `users`; Mongo default `_id`, unique `email`, `departmentId`/`designationId`
  indexed, nullable `googleId`, timestamps.
- `src/infrastructure/database/mongoose/mappers/user.mapper.ts` — restores
  `User` from `UserRecord` (defaulting `googleId` to null).
- `src/infrastructure/database/mongoose/repositories/mongoose-user.repository.ts`
  — `list` builds token-based `$and`/`$or` case-insensitive search over first
  name, last name, and email, filters `departmentId`/`designationId`, sorts
  `{ firstName: 1, lastName: 1, _id: 1 }`, applies skip/limit, and returns
  total. `findById` parses ObjectId (invalid → `null`), `findByEmail`
  (lowercased), and `save` creates with Mongo default `_id` or updates by
  ObjectId.

### Presentation

- `src/presentation/http/schemas/user.schemas.ts` — `userBodySchema` (Zod for
  names, phone country code/number, email, `designationId`, `departmentId`),
  `userIdParamSchema`, and `listUsersQuerySchema` (`page` default 1, `limit`
  default 9, `q`, `departmentId`, `designationId`).
- `src/presentation/http/controllers/user.controller.ts` — `list`
  (`{ data, meta }`), `create` (`201 { data }`), `update` (`200 { data }`).
- `src/presentation/http/routes/user.routes.ts` — `GET /`, `POST /`,
  `PATCH /:id` mounted at `/users` under `/api/v1`.

### Wiring and seed

- `src/main/container.ts` — constructs `MongooseUserRepository`, user use
  cases (wired to department/designation repositories), and `UserController`.
- `src/main/access-seed.ts` — default departments and designations plus
  `seedAccessMasters`, `ensureDepartment`, and `ensureDesignation`.
- `src/main/seed-users-sample.ts` (`npm run seed:users-sample`) — seeds access
  masters, upserts sample users including `pratiyush@curiomiles.com`
  (Management / Founder), preserves linked `googleId` on existing users, and
  grants the Founder designation all permission keys.
- `src/main/migrate-users-to-entity-ids.ts` (`npm run migrate:users-access`) —
  seeds masters and converts legacy string `department`/`designation` fields on
  users into `departmentId`/`designationId`.

## Authentication (Google SSO)

- Ports: `src/application/ports/google-identity-verifier.port.ts` and
  `src/application/ports/token-service.port.ts`.
- Adapters: `src/infrastructure/auth/google-auth-library-identity-verifier.ts`
  verifies Google ID tokens with `google-auth-library` using
  `GOOGLE_CLIENT_ID`; `src/infrastructure/auth/jose-token-service.ts` signs and
  verifies HS256 JWTs (`JWT_SECRET`, `JWT_EXPIRES_IN`).
- `src/application/services/effective-permissions.ts` — `combinePermissions`
  and `resolveUserPermissions` union rule sets and make `users.manage` imply
  `users.view`; shared by permission lookup and auth responses.
- `src/application/use-cases/auth/login-with-google.use-case.ts` — public
  Google login: checks SSO configuration (`SSO_NOT_CONFIGURED`), verifies ID
  token (`INVALID_GOOGLE_TOKEN`), requires verified email (JWT `subject` is the
  user's MongoDB `_id` string)
  (`SSO_EMAIL_NOT_VERIFIED`), enforces `GOOGLE_ALLOWED_DOMAIN` including hosted
  domain (`SSO_DOMAIN_NOT_ALLOWED`), requires an onboarded user by email
  (`SSO_ACCOUNT_NOT_PROVISIONED`), links `googleId` on first login
  (`GOOGLE_ACCOUNT_MISMATCH` on mismatch), and returns `accessToken`,
  `tokenType`, `expiresIn`, resolved user DTO, and effective permissions.
- `src/application/use-cases/auth/get-current-session.use-case.ts` — loads the
  user from token subject (`ACCOUNT_INACTIVE` if missing), resolves
  department/designation refs and effective permissions for `/auth/me`.
- `src/application/use-cases/auth/verify-access-token.use-case.ts` — verifies
  Bearer tokens and throws `INVALID_TOKEN` on failure.
- `src/presentation/http/middlewares/auth.middleware.ts` — requires
  `Authorization: Bearer <token>` (`AUTHENTICATION_REQUIRED`), attaches
  `request.authUserId`, and exposes `getAuthenticatedUserId`.
- `src/presentation/http/schemas/auth.schemas.ts`,
  `src/presentation/http/controllers/auth.controller.ts` — validate `{ idToken }`
  and serve `/auth/google` and `/auth/me`.
- `src/presentation/http/routes/api.routes.ts` — registers public
  `POST /auth/google`, applies `authMiddleware`, then registers
  `GET /auth/me` and all protected resource routers.

## Access control (departments, designations, permissions)

- `src/domain/entities/department.entity.ts` — `Department` (`create` with empty
  id until persistence, `rename`, `restore`, `id`, `name`, `toProps`); name 1–60
  chars; codes `DEPARTMENT_NAME_INVALID`.
- `src/domain/entities/designation.entity.ts` — `Designation` with the same
  shape; codes `DESIGNATION_NAME_INVALID`.
- `src/domain/entities/permission-rule.entity.ts` — `PERMISSION_KEYS`,
  `PERMISSION_TARGET_TYPES` (`department` | `designation`), and
  `PermissionRule` (`create` with empty id until persistence, `update`,
  `restore`, `toProps`). Permissions are
  deduplicated and ordered by `PERMISSION_KEYS`; invalid keys/targets throw
  `PERMISSION_KEY_INVALID`/`PERMISSION_TARGET_INVALID`.
- `src/domain/repositories/{department,designation,permission-rule}.repository.ts`
  — list/find/save/remove ports; department/designation repos expose `isInUse`.
- `src/application/constants/permission-catalog.ts` — labels, groups
  (`tab`/`action`), and descriptions for each permission key.
- `src/application/dtos/access.dto.ts` — settings DTO (catalog +
  departments/designations with permissions), rule DTO, user permissions DTO.
- `src/application/use-cases/departments/*` and `.../designations/*` — list,
  create (duplicate → `*_NAME_TAKEN`), update (rename; not found →
  `*_NOT_FOUND`), delete (in use → `*_IN_USE`).
- `src/application/use-cases/permissions/get-permission-settings.use-case.ts`
  — combines masters and rules into settings for the Permissions page.
- `src/application/use-cases/permissions/set-permission-rule.use-case.ts` —
  validates target existence, upserts rule by `{ targetType, targetId }`.
- `src/application/use-cases/permissions/get-user-permissions.use-case.ts` —
  loads user (`USER_NOT_FOUND`), unions department/designation rules, adds
  `users.view` when `users.manage` is granted, returns ordered key list.
- Infrastructure: models/mappers/repos for `departments`, `designations`
  (`nameKey` unique) and `permission_rules` (unique target index), all with
  Mongo default `_id` and no custom `id` field;
  `MongooseDepartmentRepository.isInUse`/`MongooseDesignationRepository.isInUse`
  check `users` references and `permission_rules` targets.
- Presentation: `access.schemas.ts`, `department.controller.ts`,
  `designation.controller.ts`, `permission.controller.ts`; routes mounted at
  `/access/departments`, `/access/designations`, and `/access` (`/permissions`,
  `/users/:userId/permissions`).
- Frontend stores the "View as" user id and uses
  `GET /access/users/:userId/permissions` to decide sidebar links, routes, and
  user-management actions. Destination, media, and product routes additionally
  enforce their keys server-side through `createPermissionMiddleware`
  (`403 PERMISSION_DENIED`); the remaining API routes require authentication.

## Destination module (geographical master + curated destinations)

### Domain

- `src/domain/services/geo-text.ts` — `normalizeGeoText` (NFKD, strip Latin
  diacritics, lowercase, preserve Unicode letters/marks, collapse whitespace),
  `tokenizeGeoText`, `escapeRegexLiteral`, `levenshteinDistance`.
- `src/domain/entities/geo-place.entity.ts` — `GeoPlace` with imported/internal
  data source, verification status, admin1-4 codes/names, coords/elevation/
  population/timezone/source metadata, name keys/tokens; `createInternal` sets
  no GeoNames ID, source `internal`, verified status; `updateInternal` preserves
  place identity.
- `src/domain/entities/country.entity.ts` — country metadata (ISO codes,
  capital, continent, currency, phone, population/area, languages/language
  names, neighbours, timezones, GeoNames ID, source file).
- `src/domain/entities/destination-category.entity.ts` — taxonomy validation
  (name 1–80, unique nameKey derived, optional parent, description, active,
  sort order); `DestinationCategory.update` rejects self-parenting.
- `src/domain/entities/destination.entity.ts` — normalized destination fields
  (name/key, descriptions, category/subcategory, tags, location fields,
  country, geoPlace link, source type/external reference, images, highlights,
  best time, notes, workflow status, actors/timestamps); `DestinationInput`
  status create accepts `draft`/`pending_review`; `Destination.update` preserves
  workflow/actors; transitions: `submitForReview` (draft/archived →
  pending_review), `verify` (pending_review → verified), `publish` (verified →
  published), `archive` (idempotent); derived `verificationStatus` and
  `publicationStatus`.
- `src/domain/entities/import-job.entity.ts` — import statuses
  (`queued/running/completed/completed_with_errors/failed`), counters,
  stage progress, capped error log, retry parent.
- `src/domain/entities/audit-log.entity.ts` — audit record props.
- Repository ports: `geo.repository.ts` (search/list/nearby/place/names/
  relations/children/ancestors/countries/admin areas/features/stats),
  `destination.repository.ts` (filtered list, find, save, duplicate lookup,
  linked-place IDs by category, counts), `destination-category.repository.ts`,
  `import-job.repository.ts`, `audit-log.repository.ts`.
- `src/application/ports/geo-import.port.ts` — `GeoImportRunner` validation/run
  contract implemented by the infrastructure importer.

### Application

- `geo-search.use-cases.ts` — `SearchGeoUseCase` (category filter resolves
  linked destination geoPlaceIds; passes filters to repo; maps feature/country
  names), `SuggestGeoUseCase` (bounded limit), `SearchNearbyGeoUseCase`,
  `ListGeoPlacesUseCase` (paginated; uses search for `q`/category).
- `geo-details.use-cases.ts` — `GetGeoPlaceUseCase` (detail + names page +
  relations + ancestors), `GetGeoPlaceNamesUseCase`,
  `GetGeoPlaceRelationsUseCase` (stored relations + derived admin parents),
  `GetGeoPlaceChildrenUseCase`, `GetGeoPlaceAncestorsUseCase` (country + admin
  places top-down), `ListCountriesUseCase`, `GetCountryUseCase`,
  `ListCountryAdministrativeAreasUseCase` (level 1/2 + parent code),
  `ListAdministrativeAreaChildrenUseCase` (requires administrative feature
  class), `ListFeatureClassesUseCase`, `ListFeatureCodesUseCase`.
- `destinations/destination.use-cases.ts` — `ListDestinationsUseCase`/
  `SearchDestinationsUseCase` (list + lookup map for category/country/creator/
  linked place/feature names), `GetDestinationUseCase`,
  `CreateDestinationUseCase` (active category/subcategory validation, country
  validation, duplicate destination check, linked place country validation,
  external-reference requirement, or internal place creation with nearby
  duplicate guard + admin relations), `UpdateDestinationUseCase` (duplicate
  check excluding self, link/update internal place, preserve workflow),
  `TransitionDestinationUseCase` (`submitForReview/verify/publish/archive` +
  audit), `GetDestinationOverviewUseCase` (live geo/destination/import/audit
  stats, recent activity/imports, feature classes).
- `destination-categories/destination-category.use-cases.ts` — list (active
  filter), create (unique name, parent exists), update (unique name, parent
  exists, cycle detection with walk-up), audit logs.
- `geo-imports/geo-import.use-cases.ts` — `ValidateGeoImportUseCase`,
  `StartGeoImportUseCase` (reject concurrent country job, create queued job,
  schedule runner via `setImmediate`, audit), `ListGeoImportsUseCase`,
  `GetGeoImportUseCase`, `RetryGeoImportUseCase` (only failed/
  completed_with_errors; new job with `retryOf`).
- `auth/check-permission.use-case.ts` — resolves effective permissions for the
  authenticated user; missing user → `ACCOUNT_INACTIVE`, missing permission →
  `ForbiddenError` `PERMISSION_DENIED`.
- `services/destination-lookup.ts` — batches categories, countries, creators,
  linked places and feature metadata for destination DTO mapping.

### Infrastructure

- Models (`src/infrastructure/database/mongoose/models/`):
  `country.model.ts`, `geo-place.model.ts` (unique sparse `geonameId`, feature
  class/code + country/admin indexes, normalized name/nameTokens indexes,
  `2dsphere` location, country+population sort index, source/status index; no
  custom `id`), `geo-place-name.model.ts` (unique sparse `alternateNameId`,
  geoPlaceId/language, normalizedName/nameTokens indexes),
  `geo-place-relation.model.ts` (unique from/to/type relation index),
  `geo-feature-class.model.ts`, `geo-feature-code.model.ts`,
  `destination-category.model.ts` (unique `nameKey`, parent active index),
  `destination.model.ts` (unique `{nameKey,countryCode}`, status/category/
  country indexes, 2dsphere location), `import-job.model.ts`,
  `audit-log.model.ts`.
- Mappers `geo.mapper.ts` and `destination.mapper.ts` convert lean documents
  using `_id.toString()` and normalize optional arrays/date fields.
- `mongoose-geo.repository.ts` — list/search/nearby/details/names/relations/
  children/ancestors/countries/admin areas/features/stats. Search combines
  escaped anchored prefix regexes on normalized primary/ascii names, token
  `$all`, and alternate-name matches; scores by exact/prefix/alternate match in
  an aggregation, sorts by score/population/name, then paginates via `$facet`.
  If no direct result, multi-word queries retry with the first token; a bounded
  first-3-character prefix candidate set with Levenshtein distance provides
  basic typo fallback. Nearby uses `$geoNear` (2dsphere) + `$limit`.
  Children/ancestors use admin codes/feature codes (ADM1→ADM2, ADM2→populated
  places) with relation fallback; internal place ancestors resolve by admin
  code/name. Stats use parallel `countDocuments` with indexed predicates.
- `mongoose-destination.repository.ts` — escaped/anchored search over nameKey/
  names/admin/city, category/country/creator filters, derived verification/
  publication status to status sets, updatedAt sort, ObjectId parsing,
  GeoJSON location maintenance, duplicate lookup, category-linked place IDs.
- `mongoose-destination-category.repository.ts`,
  `mongoose-import-job.repository.ts` (list/filter, recent, failed count,
  active-by-country, capped `$push` error log), `mongoose-audit-log.repository.ts`.
- `src/infrastructure/geo-import/geonames-importer.ts`:
  - `validate(countryCode)` checks file presence/required-vs-optional, zip
    entries (`IN.txt`/`alternateNamesV2.txt`/`hierarchy.txt`), country dump
    column shape, `countryInfo` country row, hierarchy `parentId childId type`
    structure, and counts metadata rows.
  - `run(jobId)` validates, loads metadata (countryInfo, timezones,
    iso-languagecodes→language names, featureCodes/classes, admin1/admin2 code
    maps), writes metadata/country/features when not dry-run, streams country
    dump in batches (1000) via `unzip -p` + stream line splitter (not readline),
    validates rows (IDs/names/coords/class/code/country), logs malformed rows
    capped, bulk-upserts places keyed by `geonameId` (sparse index) with
    `$setOnInsert` verification state so internal records aren't touched,
    updates progress per batch, then filters `alternateNamesV2.txt` by the compact
    India GeoNames ID set and bulk-upserts names in batches, writes admin
    `admin_parent` relations + validated hierarchy relations (parent, child
    column order), and records completion/errors/audit. Dry-run parses/validates
    and reports counts without writes (inserted/updated 0). Fatal errors mark
    job failed. Memory stays bounded except the country ID set used to filter
    global alternate names.
- `src/main/import-geonames.ts` (`npm run geo:import -- --country IN
[--dry-run] [--data-dir PATH]`) — validates, runs synchronously for CLI,
  prints counts/errors and exits non-zero on failure.
- `src/main/seed-destination-categories.ts`
  (`npm run seed:destination-categories`) — idempotently seeds 17 default
  categories.

### Presentation

- Schemas: `geo.schemas.ts` (search/list/suggest/nearby/children/countries/
  admin-area/feature queries/params), `destination.schemas.ts` + constants
  (full destination body with image URL check, update omits status, list
  filters statuses, category create/partial update, includeInactive query),
  `geo-import.schemas.ts` (country uppercase, dryRun, job status filter).
- Controllers: `GeoController`, `DestinationController`,
  `DestinationCategoryController`, `GeoImportController`.
- Routes: `/geo/*` (all `destination.read`), `/destinations/*` (read/list/
  search/overview read; create create; update/submit-review update; verify;
  publish; archive), `/destination-categories` (read/manage),
  `/admin/geo/imports` (all `destination.import.manage`, including validate/
  list/detail/retry), mounted under `/api/v1` after auth middleware.
- `permission.middleware.ts` — resolves authenticated user and requires the
  configured permission, returning `403 PERMISSION_DENIED` (or `401` inactive).
- `src/main/container.ts` wires Mongoose repositories, `GeoNamesImporter`,
  permission middleware factory, geo/destination/category/import use cases and
  controllers; `src/main/app.ts` passes them to `createApiRouter`.

## Media gallery

### Domain

- `src/domain/entities/media-folder.entity.ts` — `MediaFolder` validates name
  (trimmed 1–80 chars), derives lowercase `nameKey`, validates optional
  description (max 500) and stores `createdBy`; `create/update/restore`; id is
  empty until persisted.
- `src/domain/entities/media-asset.entity.ts` — MIME constants for images
  (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) and videos
  (`video/mp4`, `video/webm`, `video/quicktime`), `MEDIA_EXTENSIONS`,
  `mediaTypeForMimeType`, and validation helpers (`normalizeMediaMetadata`,
  file name/key/url/mime/size/title/alt/destinationId/tags/source). `MediaAsset`
  stores `mediaType` (`image`/`video`), optional `width`/`height` (positive
  integers, both or neither), video `durationSeconds` (positive ≤ 86400s,
  cleared for images), title (1–160), alt (max 160),
  destinationId (nullable), tags (deduped case-insensitively, max 20, 1–40
  chars, no commas), and source (`internal`/`vendor`).
- `src/domain/services/media-type.ts` — `detectImageMimeType`,
  `detectVideoMimeType` (ISO BMFF `ftyp` MP4/MOV brands; EBML `webm` DocType),
  and `detectMediaType` returning `{ mimeType, mediaType }` or `null`.
- Repository ports: `media-folder.repository.ts` (`list`, `findById`,
  `findByName`, `save`, `delete`) and `media-asset.repository.ts` (`list` with
  folder/q/mediaType/source/destinationId/tag/page/limit, `countByFolder`,
  `listByFolderId`, `findById`, `save`, `delete`, `deleteByFolderId`, and
  `listTags` aggregation).

### Application

- `ports/media-storage.port.ts` — `MediaStoragePort` (`uploadObject`,
  `deleteObjects`, `publicUrl`); `ports/media-direct-upload.port.ts` —
  `MediaDirectUploadPort` (`createUploadUrl`, `readObjectHead`,
  `inspectObject`).
- `dtos/media.dto.ts` / `mappers/media.mapper.ts` — folder DTO with `assetCount`;
  asset DTO with media type, `width`/`height`/`durationSeconds`, metadata, tags, source, resolved `destinationName`,
  storage `key` and link `url`.
- `use-cases/media/media.use-cases.ts`:
  - `ListMediaFoldersUseCase`, `CreateMediaFolderUseCase` (unique
    `MEDIA_FOLDER_NAME_TAKEN`), `UpdateMediaFolderUseCase`,
    `DeleteMediaFolderUseCase` (deletes stored objects, asset docs, then folder).
  - `ListMediaAssetsUseCase` — validates optional folder, resolves destination
    names through `DestinationReferencePort`, returns paginated items and meta.
  - `ListMediaTagsUseCase` — unique existing tags with usage counts (optional
    `q` prefix filter) for upload suggestions.
  - `CreateMediaAssetUseCase` — validates folder, buffer, magic-byte-detected
    type, type-specific size limits, dimensions/duration, metadata/title/source, destination
    existence (via `DestinationReferencePort`), canonical tags; generates
    `website-database-store/media-service/{name}-{folderId}/{imageName}-{assetId}<ext>`
    (`MEDIA_STORAGE_PREFIX`, `buildMediaFolderKeyPrefix`, `buildMediaObjectKey`;
    asset id is pre-allocated via `MediaAssetRepository.generateId`/`insert`),
    uploads through storage, saves; cleans up
    the object if persistence fails.
  - `PresignMediaUploadUseCase` — validates folder, declared type/size,
    metadata/destination/tags, generates key, requests a presigned PUT target
    from `MediaDirectUploadPort`; fails `MEDIA_DIRECT_UPLOAD_UNAVAILABLE` when
    no direct port exists.
  - `CompleteMediaUploadUseCase` — validates folder/key ownership/fileName/
    metadata, inspects stored object size, reads leading bytes to detect type,
    rejects extension/type mismatches or oversized objects and deletes invalid
    objects, then saves and returns the DTO.
  - `UpdateMediaAssetUseCase` — loads the asset (`MEDIA_ASSET_NOT_FOUND`),
    merges partial metadata changes with existing values, validates via
    `normalizeMediaMetadata`, canonicalizes tags, validates/resolves the
    destination, preserves folder/file/key/url/type/size/creator fields, and
    returns the updated DTO.
  - `DeleteMediaAssetUseCase` — deletes the stored object then asset document.

### Infrastructure

- `src/infrastructure/media/s3-media-storage.adapter.ts` —
  `S3MediaStorageAdapter` implements both storage and direct-upload ports:
  `PutObjectCommand`/`DeleteObjectsCommand`, presigned PUT via
  `@aws-sdk/s3-request-presigner`, `GetObjectCommand` range read for magic
  bytes, `HeadObjectCommand` for content type/size. `publicUrl` prefers
  `AWS_S3_PUBLIC_BASE_URL`, then `AWS_S3_ENDPOINT` (path-style or virtual-host),
  then `https://<bucket>.s3.<region>.amazonaws.com/<key>`. A missing bucket
  throws `MEDIA_STORAGE_NOT_CONFIGURED`; S3 failures map to
  `MEDIA_STORAGE_UNAVAILABLE`.
- `src/infrastructure/media/local-media-storage.adapter.ts` — development/test
  driver writing under `MEDIA_LOCAL_DIR` with path-escape protection; links use
  `MEDIA_LOCAL_PUBLIC_BASE_URL` or
  `http://localhost:<PORT>/api/v1/media/files/<key>`.
- Models/mappers/repositories: `media-folder.model.ts` (`mediaFolders`, unique
  `nameKey`), `media-asset.model.ts` (`mediaAssets`, unique `key`,
  `{ folderId, createdAt }` and `{ mediaType, createdAt }` indexes,
  `destinationId` index, metadata fields), `mappers/media.mapper.ts`,
  `mongoose-media-folder.repository.ts`, `mongoose-media-asset.repository.ts`
  (escaped title/fileName/alt search, mediaType/source/destination/tag filters,
  folder counts, tags aggregation).

### Presentation

- `schemas/media.schemas.ts` — folder create/update bodies, id/folder params,
  multipart metadata (`title`, `alt?`, `destinationId?`, tags from repeated or
  comma-separated fields, `source`), presign/complete bodies, asset list query
  filters, tag query.
- `middlewares/media-upload.middleware.ts` —
  `createMediaUploadMiddleware(maxBytes)` uses `multer` memory storage for a
  single `file` field; `LIMIT_FILE_SIZE` maps to `MEDIA_ASSET_SIZE_INVALID`,
  other multer errors to `MEDIA_UPLOAD_INVALID`.
- `controllers/media.controller.ts` + `routes/media.routes.ts` — every route
  requires `media.manage`: `GET /config`, `GET /tags`,
  `POST /uploads/presign`, `POST /uploads/complete`, folder CRUD,
  `GET /assets`, `POST /folders/:folderId/assets`, `PATCH /assets/:id`,
  `DELETE /assets/:id`.
- `src/main/app.ts` serves local media files cross-origin at
  `/api/v1/media/files` when the local driver is active (with a
  `MEDIA_FILE_NOT_FOUND` fallback); `src/main/container.ts` selects S3 or local
  storage (explicit `MEDIA_STORAGE_DRIVER`, otherwise S3 when a bucket is
  configured or in production, local disk in development), enables
  `mediaDirectUpload` for S3 or injected overrides, exposes media config
  `{ directUpload, maxImageUploadMb, maxVideoUploadMb }`, and wires the media
  use cases, controller, and upload middleware (multipart max is the larger of
  image/video limits).

## Product catalogue

### Domain

- `src/domain/entities/product.entity.ts` — constants
  `PRODUCT_OPERATED_BY` (`in_house`/`partner`/`dmc`), `PRODUCT_VISIBILITIES`
  (`public`/`internal`), `PRODUCT_LIFECYCLES` (`draft`/`published`),
  `PRODUCT_TYPES` (`community`/`customised`), `PRODUCT_DEPARTURE_MODES`
  (`fixed_dates`/`on_request`), `PRODUCT_SLUG_PREFIX`
  (`curiomiles.com/trip/`), `DEFAULT_VIBE_TITLE` (`Is this trip for me?`), and
  `PRODUCT_PACKAGE_TIERS` (`budget`/`standard`/`premium`) with
  `PRODUCT_PACKAGE_TIER_LABELS`. `Product.create`,
  `Product.update`, `Product.publish`, and `Product.restore` normalize/validate
  title, slug (derived from title when empty), DMC details (required only for
  `dmc`, cleared otherwise), visibility, product code + uppercase unique
  `productCodeKey`, product type and derived `departureMode`, destination ids
  - mandatory primary, start/end points, age and group ranges, women-only flag,
    optional event activity, audience/theme ids, metadata, editable vibe title
    (default `Is this trip for me?`, 1–160 chars), and unique activity category
    ratings (1–5 stars), package tiers (`packages` of `{ tier, displayName }`
    normalized to canonical order with default display names; empty lists are
    allowed on drafts), and the shared day-wise `itinerary` (nullable
    on drafts; validated by `normalizeProductItinerary`; update preserves it
    when omitted; `updateItinerary` replaces it), and the nullable
    `inclusionExclusionFaq` (validated by `normalizeProductInclusionExclusionFaq`;
    preserved on update when omitted; `updateInclusionExclusionFaq` replaces
    it), and nullable `media` (validated by `normalizeProductMedia`, preserved
    on update when omitted; `updateMedia` replaces it). New products start in
    `draft` with `packages: []`, `itinerary: null`, `inclusionExclusionFaq: null`,
    and `media: null` when omitted; `updatePackages`, `updateItinerary`,
    `updateInclusionExclusionFaq`, and `updateMedia` replace their respective
    fields. `Product.publish` evaluates `evaluateProductPublishingChecks` and
    fails with the first missing check's stable code before moving
    `draft` → `published` once with `publishedBy`/`publishedAt`;
    `Product.saveDraft` updates `updatedBy`/`updatedAt` only and rejects
    already-published products with `PRODUCT_LIFECYCLE_INVALID`.
- `src/domain/entities/product-itinerary.entity.ts` — itinerary constants
  (`PRODUCT_ITINERARY_START_END_TYPES`, `PRODUCT_TRANSFER_MODES`,
  `PRODUCT_MEAL_TYPES`, `PRODUCT_ITINERARY_ITEM_TYPES`) and types
  (`ProductItinerary`, day kinds `start`/`day`/`end`, tier content
  `{ items: ProductItineraryItem[] }` with ordered `stay`, `transfer`,
  `activity` (including `leisure` boolean defaulting false), `note`, and
  `meals` items). `normalizeProductItinerary` validates
  the selected start/end pattern, day count/order, required 1–160 char day
  titles, optional overnight/description lengths, and per-tier ordered items
  (stay/activity ids, transfer destinations/names/mode, 1–500 char notes,
  canonical meals, max 50 items, valid types); `cloneProductItinerary`
  deep-copies for entity restore/`toProps`.
- `src/domain/entities/product-inclusion-exclusion-faq.entity.ts` — types for
  `ProductInclusionExclusionFaq` with `inclusions`/`exclusions`
  (`sameForAll`, per-tier `{ items, specialNotes }`) and `faqs` (`sameForAll`,
  per-tier `{ question, answer }[]`). `emptyProductInclusionExclusionFaq`,
  `cloneProductInclusionExclusionFaq`, and `normalizeProductInclusionExclusionFaq`
  enforce defaults (`sameForAll` false, empty tiers), mirror the `budget` tier
  into `standard`/`premium` when `sameForAll` is true, and validate limits/lengths
  with `PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID` / `PRODUCT_INCLUSION_INVALID` /
  `PRODUCT_EXCLUSION_INVALID` / `PRODUCT_FAQ_INVALID`.
- `src/domain/entities/product-media.entity.ts` — `PRODUCT_MEDIA_VIEWPORTS`
  (`desktop`/`mobile`), `PRODUCT_MEDIA_COVER_TYPES` (`single_image`/
  `image_carousel`/`video`), limits (30 images per viewport, 10 carousel
  images), and `normalizeProductMedia` / `cloneProductMedia`. Requires 1–30
  unique image ids per viewport, a cover per viewport, image covers drawn from
  that viewport's items (single = 1, carousel = 2–10 ordered ids), and video
  covers with exactly one id; errors: `PRODUCT_MEDIA_INVALID`,
  `PRODUCT_MEDIA_ITEMS_REQUIRED`, `PRODUCT_MEDIA_COVER_REQUIRED`,
  `PRODUCT_MEDIA_COVER_INVALID`.
- `src/domain/entities/product-publishing.entity.ts` —
  `evaluateProductPublishingChecks` returns ten ordered checks with
  `{ key, label, step, passed, message }` (Product Details, Packages, Itinerary,
  Inclusions, Exclusions, FAQs, Desktop Images, Mobile Images, Desktop Cover,
  Mobile Cover) plus `ready`, `passed`, and `total`. Inclusions, exclusions,
  and FAQs are counted only across the selected package tiers; shared
  `sameForAll` content is counted once and per-tier content is summed.
  `PRODUCT_PUBLISHING_CHECK_ERROR_CODES` maps each failed check key to its
  stable publish error code (`PRODUCT_DETAILS_INCOMPLETE`,
  `PRODUCT_PACKAGES_REQUIRED`, `PRODUCT_ITINERARY_REQUIRED`,
  `PRODUCT_INCLUSIONS_REQUIRED`, `PRODUCT_EXCLUSIONS_REQUIRED`,
  `PRODUCT_FAQ_REQUIRED`, `PRODUCT_MEDIA_ITEMS_REQUIRED`,
  `PRODUCT_MEDIA_COVER_REQUIRED`).
- `src/domain/entities/product-option.entity.ts` — `ProductAudience` and
  `ProductTheme` validate trimmed 1–60 char names, derive lowercase
  `nameKey`, store `sortOrder`, and support `create`/`restore`.
- Repository ports: `product.repository.ts` (`list` with search/filter/pagination,
  `findById`, `findBySlug`, `findByProductCodeKey`, `save`) and
  `product-option.repository.ts` (`ProductAudienceRepository`,
  `ProductThemeRepository`: `list`, `findById`, `findByIds`, `findByNameKey`,
  `save`).

### Application

- `dtos/product.dto.ts` + `mappers/product.mapper.ts` — `ProductDTO` includes
  resolved `destinations` (with `isPrimary`), `eventActivityName`, `audiences`,
  `themes`, and `activityRatings` with category names, plus `tripUrl`
  (`https://curiomiles.com/trip/<slug>`), plus `packages`, `itinerary`,
  `inclusionExclusionFaq` (cloned or `null`), and `media` (each viewport's
  image items and cover items resolved to `{ id, url, mediaType, mimeType,
title, alt, width, height, durationSeconds }` with cover `type` and
  `mediaIds`, or `null`); `ProductOptionDTO` exposes
  `{ id, name, sortOrder }`.
- `use-cases/products/product-option.use-cases.ts` —
  `ListProductAudiencesUseCase`/`ListProductThemesUseCase` lazily seed defaults
  when empty; `CreateProductAudienceUseCase`/`CreateProductThemeUseCase` assign
  the next sort order and reject duplicate names case-insensitively with
  `PRODUCT_AUDIENCE_NAME_TAKEN`/`PRODUCT_THEME_NAME_TAKEN` (also mapping Mongo
  duplicate key errors).
- `use-cases/products/product.use-cases.ts` — `ProductDependencies` bundles
  product/option/activity/supply-option/audit repositories and the destination
  reference port. Shared helpers build lookups for resolved DTO names, validate
  destination/activity/audience/theme/activity-category references, and assert
  unique slug/product code. `validateItineraryReferences` walks each tier's
  ordered items, resolving stay/activity ids through the stay/activity
  repositories, transfer destination ids through `DestinationReferencePort`,
  and checking every day's `overnightDestinationId` is one of the product's
  `destinationIds` (`PRODUCT_ITINERARY_OVERNIGHT_INVALID`); `buildLookup`
  resolves stay names/destinations/locations/star rating/type names, activity
  names/destinations/categories/durations, transfer destination names, and
  day `overnightDestinationName` for DTOs. `ListProductsUseCase`,
  `GetProductUseCase`,
  `CreateProductUseCase`, `UpdateProductUseCase`, `UpdateProductPackagesUseCase`,
  `UpdateProductItineraryUseCase`, `UpdateProductInclusionExclusionFaqUseCase`,
  `UpdateProductMediaUseCase`, `GetProductPublishingChecksUseCase`,
  `SaveProductDraftUseCase`, and `PublishProductUseCase` implement the
  workflows, raise `PRODUCT_NOT_FOUND` (404),
  `PRODUCT_SLUG_TAKEN`/`PRODUCT_CODE_TAKEN` (409), and validation errors for
  unresolved references; create/update/publish and packages/itinerary/
  inclusion-exclusion-FAQ/media updates write audit logs
  (`product.inclusion_exclusion_faq_updated`, `product.media_updated`).
- `validateMediaReferences` resolves all image item ids through
  `MediaAssetRepository.findByIds`, verifying they exist and are images
  (`PRODUCT_MEDIA_ITEM_INVALID`), and resolves video cover ids verifying
  existence and `mediaType === "video"` (`PRODUCT_MEDIA_VIDEO_COVER_INVALID`).
  `buildLookup` also loads all referenced media assets to populate the media
  lookup map for DTO resolution.
- `UpdateProductInclusionExclusionFaqUseCase` loads the product, calls
  `Product.updateInclusionExclusionFaq` with the normalized payload, saves, and
  clears/records audit metadata (`inclusionsSameForAll`,
  `exclusionsSameForAll`, `faqsSameForAll`).
- `UpdateProductMediaUseCase` loads the product, calls `Product.updateMedia`,
  validates media references, saves, and records audit metadata
  (`desktopImageCount`, `mobileImageCount`, `desktopCoverType`,
  `mobileCoverType`).
- `GetProductPublishingChecksUseCase` loads the product and returns
  `toProductPublishingChecklistDTO(evaluateProductPublishingChecks(...))`;
  `SaveProductDraftUseCase` calls `Product.saveDraft`, saves, and writes audit
  log `product.draft_saved`.

### Infrastructure

- `models/product.model.ts` (`products` collection, unique `slug` and
  `productCodeKey`, indexes on lifecycle/visibility/operatedBy/productType/
  departureMode/destinations/audiences/themes/activity/updatedAt; embedded
  sub-schemas for `itinerary`, nullable `inclusionExclusionFaq` with per-tier
  inclusion content / special notes / FAQ lists, and nullable `media` with
  desktop/mobile image id arrays and cover `{ type, mediaIds }`) and
  `models/product-option.model.ts` (`product_audiences`, `product_themes` with
  unique `nameKey` and `sortOrder` index).
- `mappers/product.mapper.ts` (maps embedded packages, itinerary,
  inclusion/exclusion/FAQ, and media content through domain clone/normalizers),
  `mappers/product-option.mapper.ts`, and repositories
  `mongoose-product.repository.ts` (escaped title/slug/code `q` regex, filters,
  updatedAt desc + `_id` desc sort) and
  `mongoose-product-option.repository.ts` (shared option repository base for
  both collections).

### Presentation

- `schemas/product.schemas.ts` — create/update product body (all fields;
  numeric fields parsed from inputs; optional `inclusionExclusionFaq` sections),
  inclusion/FAQ body schemas (`productInclusionExclusionFaqBodySchema`,
  `updateProductInclusionExclusionFaqBodySchema`), media body schema
  (`productMediaBodySchema` / `updateProductMediaBodySchema`), list query schema (`page`,
  `limit` max 50 default 12, `q`, lifecycle/visibility/operator/type/departure
  filters, destination/audience/theme id filters), product id and option name
  schemas.
- `controllers/product.controller.ts` + `routes/product.routes.ts` — every
  route requires Bearer auth and `product.manage`: `GET/POST /products`,
  `GET/PATCH /products/:id`, `PUT /products/:id/packages`,
  `PUT /products/:id/itinerary`, `PUT /products/:id/inclusion-exclusion-faq`,
  `PUT /products/:id/media`, `GET /products/:id/publishing-checks`,
  `POST /products/:id/save-draft`, `POST /products/:id/publish`, and GET/POST
  `/products/audiences` and `/products/themes` (mounted before `/:id`).
- `src/main/container.ts` wires product repositories, use cases, and
  controller; `src/main/app.ts` exposes `productController`.
- Frontend: `src/pages/products/products-page.tsx` (search, filters, paginated
  list layout with product details, destinations, packages with canonical
  mapping, updated/published dates, and View, Edit, Publish actions;
  View and product title open the read-only view; Publish routes to Step 6
  checks screen; manage options dialog),
  `product-view-page.tsx` (`/products/:id/view` read-only view of all saved
  product data: Product Details, Packages, Itinerary with tier tabs and
  read-only item rows, Inclusion / Exclusion / FAQ, and Desktop/Mobile media
  with cover previews; no inputs/forms/mutations, explicit Edit Product link
  and Review & Publish link for drafts),
  `product-stepper-page.tsx` (stepper step 1
  Product Details + Search & Sharing; create/update; Review & Publish routes to
  Step 6; conditional DMC
  fields; read-only lifecycle/departure mode; destination multi-picker with
  primary; searchable event activity picker; audience/theme chips; visibility
  with no default selection; “Vibe of this Product” heading with a Title input
  defaulting to `Is this trip for me?` and activity category rating rows with
  an “Add Category” button; supply-options link; `Next: Packages`
  save-and-continue), `product-packages-page.tsx` (stepper step 2 Packages:
  Budget/Standard/Premium checkbox cards, canonical backend tier badges,
  editable website display names, optional tier selection allowed for drafts
  with Next continuing to Step 3, and `PUT /products/:id/packages`),
  `product-itinerary-page.tsx` (stepper step 3 Itinerary: start/end pattern
  radio cards, day count, shared day cards with Day Title / Overnight In or
  Journey Ends In / Description, tier tabs only for tiers selected in Step 2
  (with a no-tier prompt when none are selected), Complete/Incomplete status,
  contextual overnight line, and copy-day / copy-all-days handlers between
  selected tiers; `PUT /products/:id/itinerary`),
  `itinerary-tier-content.tsx` (reference-style unified ordered row list per
  day/tier mixing stays, transfers, activities, notes, and meals with drag/
  drop + up/down reorder, Change/Edit dialogs, inline meals checkboxes, +Stay/
  +Transfer/+Activity/+Meals/+Note toolbar, copy controls restricted to
  selected tiers, activity leisure toggle
  (`Leisure activity` — customer does this activity on their own) with Leisure
  badge, and Copy day / Copy all days actions), `itinerary-stay-dialogs.tsx` (Stays manager popup + stay picker),
  `itinerary-transfer-dialog.tsx`, `itinerary-activity-dialog.tsx`,
  `itinerary-meals-note-dialogs.tsx` (`NoteDialog`),
  `product-inclusion-exclusion-faq-page.tsx` (stepper step 4 Inclusion /
  Exclusion / FAQ: tier tabs only for tiers selected in Step 2 (or a prompt
  when none are selected), Inclusions and Exclusions
  section editors with shared-package toggles, ordered item and special-note
  lists, FAQ shared-toggle editor, autosave/draft status, Back to Itinerary,
  Next: Media, and `PUT /products/:id/inclusion-exclusion-faq`),
  `src/components/product/inclusion-exclusion-faq-editors.tsx`
  (`InclusionSectionEditor`, `FaqSectionEditor`, toggle switches, and
  add/edit dialogs for items, heading + summary special notes, and
  question + answer FAQs; up/down reorder and remove controls),
  `product-media-page.tsx` (stepper step 5 Media: separate Desktop/Mobile
  image lists, cover selection with single image / image carousel / single
  video modes, Media Gallery pickers (multi-select images with upload and
  single-select video with upload), validation, autosave/draft status, Back to
  Inclusion / Exclusion / FAQ, Next: Publish, and `PUT /products/:id/media`),
  `product-publish-page.tsx` (stepper step 6 Publish: Publishing Checks summary
  with progress, grouped per-step check cards with Complete/Missing badges and
  Open Step links, Refresh, Save Draft and Publish actions disabled per
  readiness/lifecycle, `GET /products/:id/publishing-checks`,
  `POST /products/:id/save-draft`, `POST /products/:id/publish`),
  `src/components/product/product-media-viewport-editor.tsx` (per-viewport
  image grid with dimensions/aspect ratio, cover toggle buttons and badges,
  image reorder/remove, cover previews including video player, Add Desktop/
  Mobile Images button, Choose Video Cover button),
  extended `media-picker-dialog.tsx` / `media-upload-dialog.tsx` (optional
  image/video media-kind filtering, video thumbnails, video upload support),
  `src/components/product/product-stepper-card.tsx` (6-step navigation + lifecycle badge),
  `src/lib/product-draft.ts` (per-tab sessionStorage draft read/write/clear keyed
  `curiomiles:product-draft:<productId|new>:<details|packages|itinerary|inclusion-exclusion-faq|media>`),
  `src/components/product/product-draft-status.tsx` (Saving draft / Draft saved /
  Unsaved changes kept locally / Draft save failed status).
- Frontend persistence strategy: each step writes changes to a debounced
  autosave queue for valid state, keeps an edit-version snapshot so newer edits
  are not overwritten by stale responses, mirrors dirty form state to a
  sessionStorage draft (restored on return, cleared after confirmed backend
  save), and flushes valid state before stepper/back navigation. Product Step 1
  creates a Draft in the database on Save / Next / stepper navigation to Step 2
  (new products cannot reach Step 2 without a saved product); existing Step 1
  edits autosave; Step 4 and Step 5 autosave with the same ~1s debounce and
  flush before step navigation. Step 3 `Overnight In` / `Journey Ends In` is a
  Select whose options are only the product's selected destinations
  (`product.destinations`). On Step 4, turning a `sameForAll` toggle on mirrors
  the active tier's content (or the first non-empty tier) into all three tiers
  immediately, and turning it off keeps the identical content independently
  editable per tier. On Step 5, image cover selection derives `single_image`
  for one selected image and `image_carousel` for multiple selected images in
  image order; choosing a video replaces the image cover. Step 6 loads the
  product and publishing checks, shows each step's status, and does not use
  autosave (explicit Save Draft/Publish actions). New images are
  uploaded through the existing Media Gallery picker flow and then added via
  Add selected to the viewport whose picker was opened.
  `src/components/product/event-activity-picker.tsx`,
  `src/components/product/destination-multi-picker.tsx`, and
  `src/components/product/product-options-dialog.tsx`.

## HTTP application

### `src/main/app.ts`

- `createApp({ env, logger, container, beforeApiRoutes? })` applies middleware in
  order: helmet → CORS → JSON body parser (1 MB) → pino-http → `/health` →
  optional local media static route (`/api/v1/media/files`) → optional
  `beforeApiRoutes` at `/api/v1` → `/api/v1` router → 404 → error handler.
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
- `tests/unit/domain/stay.entity.test.ts` — normalization, validation codes,
  create leaves id empty, id preservation on update.
- `tests/unit/domain/transport.entity.test.ts` — normalization, optional
  description/photo, validation codes, id preservation on update.
- `tests/unit/domain/activity.entity.test.ts` — normalization of fields/photos,
  minute duration validation, validation codes, id preservation on update.
- `tests/integration/app.test.ts` — `/health` 200 and JSON 404.
- `tests/integration/stays.routes.test.ts` — options/custom-amenity endpoints,
  create/list/pagination/filtering by option `_id`s, 24-hex ObjectId response
  ids and stored `_id` without legacy `id`, facets, update, 404 unknown/malformed
  id, invalid option ids, and validation failures against in-memory MongoDB.
- `tests/integration/transports.routes.test.ts` — create/list/pagination with
  ObjectId response ids, resolved option refs, filters (`q`, `kindId`,
  `drivenById`), update, 404 unknown id, invalid/wrong-category option ids, and
  validation failures against in-memory MongoDB.
- `tests/integration/activities.routes.test.ts` — create/list/pagination with
  ObjectId response ids, resolved category, destination facets, filters (`q`,
  destination, `categoryId`, `durationMinutes`), update, 404 unknown id,
  invalid/wrong-category option ids, and validation failures against in-memory
  MongoDB.
- `tests/integration/supply-options.routes.test.ts` — grouped options listing,
  create/rename/delete, duplicate name conflicts, not-found handling, in-use
  deletion guard for stays/transports/activities, and renamed options
  propagating to records.
- `tests/unit/domain/user.entity.test.ts` — normalization, lowercase email,
  phone digit stripping, validation codes, id preservation on update.
- `tests/integration/users.routes.test.ts` — create/list/pagination, name/email
  search, `departmentId`/`designationId` filters, resolved refs,
  case-insensitive duplicate email conflicts, update, 404 unknown id, invalid
  department/designation ids, and validation failures against in-memory MongoDB.
- `tests/unit/domain/access.entity.test.ts` — department/designation/rule
  validation, name normalization, permission dedupe/ordering, updates.
- `tests/integration/access.routes.test.ts` — department/designation CRUD,
  duplicate-name conflicts, in-use delete guards, permission settings/rules
  upsert, validation errors, and effective user permission union resolution.
- `tests/unit/application/auth.use-cases.test.ts` — Google login success/
  linking/permissions and error codes (`SSO_NOT_CONFIGURED`,
  `INVALID_GOOGLE_TOKEN`, `SSO_EMAIL_NOT_VERIFIED`, `SSO_DOMAIN_NOT_ALLOWED`,
  `SSO_ACCOUNT_NOT_PROVISIONED`, `GOOGLE_ACCOUNT_MISMATCH`), plus current
  session resolution.
- `tests/integration/auth.routes.test.ts` — 401 responses without/with invalid
  Bearer tokens, unconfigured Google login 503, seeded department/designation/
  user using Mongo `_id`s, `/auth/me` profile and permissions with a signed
  token, and missing-account `ACCOUNT_INACTIVE`.
- `tests/unit/domain/destination.entity.test.ts` — destination normalization/
  validation/status derivation/workflow transitions, category self-parent guard,
  Unicode geo text normalization and Levenshtein distance.
- `tests/integration/destinations.routes.test.ts` — fixture GeoNames validate/
  dry-run/import/re-import idempotency, alternate names, hierarchy, malformed row
  logging, search/autocomplete/fuzzy/nearby/filters, place detail/names/
  relations/ancestors/children, countries/admin areas/feature metadata,
  category CRUD/deactivation, destination create linked/internal/update/
  duplicate/validation, workflow transitions, overview live stats, backend RBAC,
  failed import/retry rules.
- `tests/unit/domain/media.entity.test.ts` — folder/asset validation and
  metadata normalization, image/video format sniffing, tags/source/destination
  validation.
- `tests/unit/infrastructure/media-storage.test.ts` — S3 public URL variants,
  presigned URL signing, unconfigured storage error, local adapter
  write/delete/URL/path-escape guard.
- `tests/integration/media.routes.test.ts` — folder CRUD/duplicates, image and
  video multipart uploads with metadata/filters/tags/destination, tag
  canonicalization and suggestions, metadata update (`PATCH`) validation,
  presigned direct upload presign/complete validation and cleanup, config/local
  direct-unavailable, delete/cascade, auth and `media.manage` RBAC.
- `tests/unit/domain/product.entity.test.ts` — product defaults/derived
  departure mode, slug/code normalization, DMC validation, ranges/ratings,
  primary destination, lifecycle-preserving update, single publish transition.
- `tests/unit/domain/product-inclusion-exclusion-faq.entity.test.ts` —
  inclusion/exclusion/FAQ defaults, shared `sameForAll` budget mirroring,
  per-tier preservation/cloning, validation error codes, and Product
  store/update/preserve/replace behavior.
- `tests/unit/domain/product-media.entity.test.ts` — desktop/mobile media
  normalization, image/cover limits and validation codes, single image /
  carousel / video cover rules, clone behavior, and Product media
  store/update/preserve/replace behavior.
- `tests/unit/domain/product-publishing.entity.test.ts` — ordered ten-check
  publishing checklist, step readiness progression, shared vs per-tier content
  counting, ready state, and cover messages.
- `tests/integration/products.routes.test.ts` — default option seeding and
  duplicate protection, product create/resolve/fetch, DMC/customised rules
  and validation error codes, unique slug/code conflicts, package tier
  canonical mapping/validation/preserve-on-edit/publish guard, shared
  itinerary structure/content/reference + overnight-destination validation and
  per-tier persistence, tiered inclusion/exclusion/special-note/FAQ management
  with shared toggles (BR-033), desktop/mobile media with image/video cover
  validation and resolved DTOs (BR-034), publishing checks endpoint, Save
  Draft, and publish gating with step-specific errors (BR-035),
  update/publish/lifecycle immutability, list search/filter/pagination, and
  `product.manage` RBAC.
- `tests/support/http.ts` — test JWT helper and authed Supertest wrapper used
  by integration tests.
