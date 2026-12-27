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
- `src/application/use-cases/stays/create-stay.use-case.ts` — `Stay.create`
  without a custom id (Mongo assigns `_id` on save), validates option ids via
  `resolveStayOptions`, saves, returns DTO whose `id` is the generated ObjectId
  string.
- `src/application/use-cases/stays/update-stay.use-case.ts` — loads stay
  (`STAY_NOT_FOUND` if missing), `Stay.update`, validates option ids, saves,
  returns DTO.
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
- `src/application/use-cases/activities/create-activity.use-case.ts` — creates
  without a custom id (Mongo assigns `_id`), validates category id via
  `resolveActivityOptions`, saves.
- `src/application/use-cases/activities/update-activity.use-case.ts` — loads
  existing (`ACTIVITY_NOT_FOUND`), updates keeping the id, validates category
  id, saves, returns DTO.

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
- Enforcement is frontend-only: frontend stores the "View as" user id and uses
  `GET /access/users/:userId/permissions` to decide sidebar links, routes, and
  user-management actions; the backend does not reject API calls by permission.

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
- `tests/support/http.ts` — test JWT helper and authed Supertest wrapper used
  by integration tests.
