# Code Logic

Module-by-module behavior of the backend. Use this to understand **how** the
code works; use [business-rules.md](business-rules.md) for **what** must be true
and [architecture.md](architecture.md) for **where** code belongs.

Paths refer to symbols, not line numbers. Tests listed here are the executable
specification.

## Domain

### `Email` — `src/domain/value-objects/email.value-object.ts`

- **Purpose:** guarantee any `Email` instance contains a valid, normalized address.
- **Inputs:** raw string.
- **Outputs:** immutable value object exposing `value`; `equals`, `toString`.
- **Flow:** trim → lowercase → length/pattern validation → construct.
- **Edge cases and errors:** empty, malformed, or longer than 254 characters
  throws `DomainError` with `INVALID_EMAIL` (BR-002).
- **Dependencies:** domain errors only.
- **Tests:** `tests/unit/domain/email.value-object.test.ts`.

### `User` — `src/domain/entities/user.entity.ts`

- **Purpose:** aggregate root and single place where user invariants are enforced.
- **Inputs:** `CreateUserProps` (id, name, email, passwordHash, optional now).
- **Outputs:** immutable entity with id/name/email/passwordHash/timestamps getters.
- **Flow:** trim id → validate id → trim and validate name (2–100) → require hash
  → validate email via `Email.create` → set timestamps → construct with private
  props.
- **Edge cases and errors:** `USER_ID_REQUIRED`, `INVALID_USER_NAME`,
  `USER_PASSWORD_HASH_REQUIRED`, `INVALID_EMAIL` (BR-001, BR-002).
- **Rehydration:** `User.rehydrate` rebuilds persisted state without re-running
  creation rules; email is still reconstructed through `Email.create`.
- **Dependencies:** `Email`, `DomainError`.
- **Tests:** exercised through use-case tests.

### `UserRepository` — `src/domain/repositories/user.repository.ts`

- **Purpose:** persistence port owned by the domain.
- **Contract:** `save`, `findById`, `findByEmail`, `findAll({limit, offset})`,
  `count`. Implementations may throw `ConflictError` for duplicate emails.
- **Tests:** in-memory implementation in unit tests; Mongoose implementation in
  integration tests.

## Application

### Ports and DTOs

- `PasswordHasher` (`application/ports/password-hasher.port.ts`): `hash`,
  `verify`. Keeps use cases independent of crypto libraries.
- `IdGenerator` (`application/ports/id-generator.port.ts`): `generate`.
- `UserDTO` excludes `passwordHash`; timestamps are ISO strings.
- `toUserDTO` maps entity → DTO (BR-007, BR-010).
- `ApplicationError` subclasses: `ValidationError` (400), `ConflictError` (409),
  `NotFoundError` (404).

### `RegisterUserUseCase`

- **Purpose:** register a new user.
- **Inputs:** name, email, password (plaintext).
- **Outputs:** `UserDTO`.
- **Flow:**
  1. Validate password length 8–128 → `ValidationError INVALID_PASSWORD` (BR-004).
  2. Normalize/validate email via `Email.create` (BR-002).
  3. Look up by normalized email → `ConflictError USER_EMAIL_ALREADY_EXISTS`
     (BR-003).
  4. Hash the password through `PasswordHasher` (BR-005).
  5. Generate id, build `User`, persist through `UserRepository.save`.
  6. Return `toUserDTO(user)` (BR-007).
- **Concurrency:** the adapter maps MongoDB duplicate-key `11000` to
  `ConflictError`, so a race between lookup and insert still yields HTTP 409.
- **Dependencies:** `User`, `Email`, `UserRepository`, `PasswordHasher`,
  `IdGenerator`.
- **Tests:** `tests/unit/application/register-user.use-case.test.ts`.

### `GetUserByIdUseCase`

- **Purpose:** fetch a single user.
- **Flow:** `findById` → missing produces `NotFoundError USER_NOT_FOUND`
  (BR-009) → `toUserDTO`.
- **Tests:** `tests/unit/application/user-queries.use-case.test.ts`.

### `ListUsersUseCase`

- **Purpose:** paginated listing for internal tools.
- **Flow:** clamp limit to 1–100 (default 20) and offset to ≥0 → run `findAll`
  and `count` in parallel → map DTOs → return `{ data, meta: {total, limit,
offset} }` (BR-008).
- **Tests:** `tests/unit/application/user-queries.use-case.test.ts`.

## Infrastructure

### Configuration — `src/infrastructure/config/env.ts`

- Validates environment with Zod (`NODE_ENV`, `PORT`, `MONGODB_URL`,
  `MONGODB_DB_NAME`, `CORS_ORIGIN`, `LOG_LEVEL`) and fails fast with an
  aggregated error. The URL must start with `mongodb://` or `mongodb+srv://`; the
  database name is trimmed, limited to 64 characters, and restricted to letters,
  numbers, underscores, and hyphens. Defaults: development, 4000, `*`, info.

### Mongoose

- `connection.ts` sets `strictQuery`, connects with a separate URL and `dbName`
  option, and wraps connect/disconnect.
- `models/user.model.ts` defines collection `users`: string `_id`, trimmed name,
  unique/lowercase/trimmed email, hash, dates, no `__v` or auto timestamps.
- `mappers/user.mapper.ts` translates `UserDocument` ↔ `User`; persistence uses
  the domain id as `_id`.
- `repositories/mongoose-user.repository.ts`:
  - `save` inserts and maps duplicate-key `11000` to `ConflictError`.
  - `findById`/`findByEmail` return `User | null`; email lookup normalizes input.
  - `findAll` sorts `createdAt` desc, `_id` asc, then applies `skip`/`limit`.
  - `count` returns the collection count.
- **Tests:** `tests/integration/users.routes.test.ts`.

### Crypto and ids

- `ScryptPasswordHasher`: 16-byte random salt, 64-byte scrypt key, stored as
  `scrypt$saltHex$keyHex`; `verify` returns false for malformed hashes and uses
  `timingSafeEqual` for comparison (BR-005).
- `CryptoIdGenerator`: `randomUUID()` (BR-006).

### Logging — `src/infrastructure/logging/logger.ts`

- Creates a pino logger with service metadata and ISO timestamps; development
  uses `pino-pretty`, other environments emit JSON.

## Presentation

### Schemas — `src/presentation/http/schemas/user.schemas.ts`

- `createUserSchema`: name 2–100, `z.email()`, password 8–128.
- `listUsersQuerySchema`: coerced integers for limit 1–100 and offset ≥0.
- `userIdParamsSchema`: non-empty id.
- Failures throw `ZodError`, mapped centrally to HTTP 400 `VALIDATION_ERROR`.

### `UserController`

- `POST /users` → parse body → `RegisterUserUseCase` → 201 `{data}`.
- `GET /users/:id` → parse params → `GetUserByIdUseCase` → 200 `{data}`.
- `GET /users` → parse query → `ListUsersUseCase` → 200 `{data, meta}`.
- Controllers do no business logic; they validate transport shape and delegate.

### Routes and middleware

- `createUserRouter` mounts `POST /`, `GET /`, `GET /:id`.
- `createApiRouter` mounts it under `/users`; `main/app.ts` mounts the API under
  `/api/v1`.
- `createErrorHandler` order: `ZodError` → 400; `DomainError`/`ValidationError`
  → 400; `NotFoundError` → 404; `ConflictError` → 409; unknown → log + 500.
  Defers to Express when headers are already sent.
- `notFoundHandler` returns 404 `ROUTE_NOT_FOUND` for unmatched routes.
- `GET /health` returns status, service, timestamp, uptime (in `main/app.ts`).

## Composition and runtime

### `src/main/container.ts`

Constructs every Mongoose repository, `ScryptPasswordHasher`, `CryptoIdGenerator`,
and the internal access resolvers; injects them into use cases; injects use
cases into the user, reference, and internal controllers. This is the only place
adapters are instantiated.

### `src/main/app.ts`

`createApp` receives env, logger, and container and applies middleware in order:
helmet → CORS → JSON body parser (1 MB) → pino-http → `/health` → optional
`beforeApiRoutes` → `/api/v1` → 404 → error handler. `beforeApiRoutes` is
mounted only at `/api/v1`; serverless entrypoints use it to wait for the
database connection. Exported separately so integration tests can run without a
listening server.

### `src/main/server.ts`

- Optionally loads `.env`, validates env, creates logger, connects MongoDB, builds
  container/app, and listens on `PORT`.
- Graceful shutdown on `SIGINT`/`SIGTERM`: closes the HTTP server, disconnects
  MongoDB, exits 0; force-exits after 10 seconds.
- Startup failures log to stderr and exit 1.

### `src/server.ts`

- Vercel serverless entrypoint. Vercel detects Express from a `server`, `app`,
  or `index` file at the root or in `src/` **that imports `express` directly**,
  so this file must keep its name and that import.
- Creates an Express app (satisfying detection) and mounts the configured app
  from `createApp`; it never calls `listen`.
- Caches one MongoDB connection promise per function instance and retries after
  a failed attempt. A `beforeApiRoutes` middleware awaits it before `/api/v1`
  routes run, so requests do not race the cold-start connection.
- `/health` and unmatched non-API paths do not wait for the database.

### Operational scripts

- `src/main/setup-indexes.ts` — connects, calls `syncIndexes()` on the three
  `custom_*` models, then disconnects. It never touches reference indexes.

## Reference data and city destinations

There is no destination entity or `destinations` collection. Reference and
custom cities are the destination records.

### Domain

- `src/domain/value-objects/slug.value-object.ts` — accent stripping, lowercase,
  non-alphanumerics → hyphens, 2–100 chars, `INVALID_SLUG`; used for custom
  region ids.
- `src/domain/models/reference-data.ts` — read models for `Region`, `Country`,
  `Currency`, `City` (plus `CityWithDistance`, `DataSource`). `City.source`
  distinguishes reference from custom records.
- Repository ports: `region`, `country`, `currency`, `city`, `pagination`.

### Application

- `utils/pagination.ts` — clamps `page`/`limit`, builds `{total, page, limit,
totalPages}`.
- Reference use cases (grouped per aggregate):
  - `region.use-cases.ts` — list, get, list countries, create custom region.
  - `country.use-cases.ts` — list, get, list country cities.
  - `city.use-cases.ts`:
    - list/get/nearby read the merged city set;
    - `CreateCityUseCase` validates name/coords, resolves the country, copies
      region/subregion, and writes `city_custom_<uuid>`;
    - `UpdateCityUseCase` loads the city, rejects reference records with
      `REFERENCE_CITY_READ_ONLY`, applies partial changes, requires coordinate
      pairs, re-resolves the country, and updates only `custom_cities`;
    - `DeleteCityUseCase` rejects reference records and deletes custom records.
  - `currency.use-cases.ts` — list, get, create custom currency.

### Infrastructure

- `models/reference.models.ts`:
  - read-only models for `regions`, `countries`, `currencies`, `cities`;
  - write models for `custom_regions`, `custom_currencies`, `custom_cities`.
- `repositories/mongoose-region.repository.ts` — merges reference + custom
  regions in memory, sorts, paginates; `create` writes only `custom_regions` and
  maps duplicate ids to `REGION_ALREADY_EXISTS`.
- `repositories/mongoose-currency.repository.ts` — same merge strategy for
  currencies; `findByIds` powers city detail; duplicate codes map to
  `CURRENCY_ALREADY_EXISTS`.
- `repositories/mongoose-country.repository.ts` — reference-only list/get with
  filters and contains search.
- `repositories/mongoose-city.repository.ts`:
  - list uses `$unionWith` against `custom_cities`, adds `source`, sorts by
    name/id, paginates, and sums both counts;
  - search is an anchored prefix regex (`^term`) to use the name index;
  - `findNearby` builds a bbox (with antimeridian wrap), unions custom cities,
    computes Haversine distance with `$atan2`, filters by exact radius, sorts,
    limits;
  - `create`/`update`/`delete` operate only on `custom_cities`; callers check
    `source` first so reference records cannot be mutated.
- `mappers/reference.mapper.ts` — translates persistence documents to domain
  models/DTOs without leaking Mongoose types.

### Presentation

- `schemas/reference.schemas.ts` — query/body validation for reference queries,
  custom creates, and `updateCitySchema` (partial update, non-empty, lat/lng
  pair); `limit` max 100, nearby radius max 1000.
- `controllers/reference.controller.ts` — `RegionController`, `CountryController`,
  `CityController`, `CurrencyController`; parse inputs and delegate. City
  `update` returns 200 and `delete` returns 204.
- `routes/reference.routes.ts` — `/near` is registered before `/:id`;
  `PATCH/DELETE /:id` handle custom city updates/deletes; region and country
  sub-resource routes are registered before their `/:id` route.
- `routes/api.routes.ts` — mounts all routers under `/api/v1`; there is no
  `/destinations` router.

## CRM

### Domain

- `entities/fresh-lead.entity.ts` — `FreshLead`:
  - requires a non-empty name; normalizes phone, destination, email, source,
    UTM, and sales-profile fields;
  - validates email, dates, amounts, travellers, and status;
  - defaults `autoLeadCreationTime` to the provided `now` (server time) when the
    source omits it;
  - stores UUID `id`, source, UTM, pipeline `status` (`fresh`, `follow_up`,
    `lost`, `won`, `unassigned`), `isHot`, assigned-salesperson snapshot, sales
    profile, activities, notes, bookings, and timestamps;
  - `updateDetails` merges editable lead/source/UTM/status/hot/assignment/sales
    fields; `addActivity`, `addNote`, and `addBooking` append attributed records;
    trip bookings may carry a `tripId` plus snapshotted title/code, primary
    traveller, pricing snapshot, per-person discount, add-ons, and deductibles;
  - `getAgeInfo` derives Fresh/Warm/Aging/Stale/Cold from `createdAt`.
- `entities/opportunity.entity.ts` — `Opportunity`:
  - validates the opportunity name, optional lead link, optional email,
    non-negative estimated value, notes, and one of
    `new`/`qualified`/`proposal`/`won`/`lost`.
- Repository ports: `fresh-lead`, `opportunity`, `sales-performance`, `pagination`.

### Application

- `use-cases/crm/fresh-lead.use-cases.ts`:
  - `CreateFreshLeadUseCase` generates the UUID through `IdGenerator`, calls
    `FreshLead.create`, saves, and returns the DTO;
  - `ListFreshLeadsUseCase` applies standard pagination, maps optional
    search/date/status/hot/assignee/exact-UTM filters to the repository port,
    translates `assignedTo=unassigned` to a null assignee id, and computes age
    once per response for consistent labels;
  - `ListFreshLeadUtmOptionsUseCase` reads sorted distinct non-empty stored
    values for every UTM field to populate the Fresh Leads dropdowns;
  - `GetFreshLeadUseCase` loads the full lead workspace;
  - `UpdateFreshLeadUseCase` resolves assignment through
    `InternalUserRepository` (active users only), then applies `updateDetails`;
  - `AddLeadActivityUseCase`, `AddLeadNoteUseCase`, and
    `AddLeadBookingUseCase` generate UUIDs and append records with the
    authenticated author; the booking use case also resolves an optional mapped
    trip id through `TripRepository` before saving;
  - `ListCrmAssigneesUseCase` returns active internal users for the assignment
    dropdown.
- `use-cases/crm/opportunity.use-cases.ts`:
  - `CreateOpportunityUseCase` generates a UUID, validates an optional `leadId`,
    and requires the linked lead to have an assigned salesperson;
  - `ListOpportunitiesUseCase` applies standard pagination.
- `use-cases/crm/sales-performance.use-case.ts`:
  - `GetSalesPerformanceUseCase` maps the repository snapshot to the dashboard
    DTO;
  - computes overall and per-salesperson won conversion rounded to one decimal;
  - merges assignment metrics and booking-author metrics by user id;
  - labels blank booking destinations as `Unspecified` and sorts destinations
    and salespeople by revenue descending.
- `mappers/crm.mapper.ts` converts entities to DTOs with ISO timestamps and the
  computed age object.

### Infrastructure

- `models/crm.models.ts` — nested `crm_fresh_leads` schema with assignment,
  sales-profile, activity, note, and booking subdocuments; bookings include
  nested primary-traveller, pricing, add-on, and deductible schemas; flat
  `crm_opportunities` schema with optional `leadId`; both use string `_id` and
  `createdAt`-descending indexes.
- `repositories/crm/mongoose-fresh-lead.repository.ts` — create, full-document
  update, find by id, and newest-first paginated list. `buildFilter` combines an
  inclusive `createdAt` range, status, hot flag, assignee (or null for
  unassigned), and an escaped case-insensitive regex `$or` across UUID, contact,
  source, UTM, assignee, and sales-requirement fields; exact UTM selections are
  applied to their nested source fields; the same filter is used for both `find`
  and `countDocuments`. `listUtmOptions` groups the collection once with
  `$addToSet` per UTM field, drops empty strings, and sorts each option list.
- `repositories/crm/mongoose-opportunity.repository.ts` — create and newest-first
  paginated list.
- `repositories/crm/mongoose-sales-performance.repository.ts` — runs one
  `$facet` aggregation over `crm_fresh_leads`: lead totals/won/assigned counts,
  total booking count/revenue, destination grouping, assignment metrics per
  salesperson, and booking-author metrics per salesperson. Booking amounts use
  `$ifNull` so a missing amount contributes zero.
- `mappers/crm.mapper.ts` — explicit field mapping, including nested UTM/activity/
  note/booking fields, so Mongoose subdocument internals never leak into API
  responses.

### Presentation

- `schemas/crm.schemas.ts` — nested public intake schema, lead update schema,
  activity/note/booking schemas, paginated lead list filters (`q`, `from`, `to`,
  `status`, `isHot`, `assignedTo`, and all 11 UTM fields) with an inverted-range
  check, and opportunity validation.
- `controllers/crm.controller.ts` — public `CrmLeadIntakeController` and
  `CrmInternalController` for lead detail, edits, threads, bookings, assignees,
  UTM dropdown options, sales performance, and opportunities. Thread authors
  come from the authenticated principal.
- `routes/crm.routes.ts` — public `POST /crm/leads`.
- `routes/internal.routes.ts` — authenticated CRM routes with `crm.read` and
  `crm.manage` guards; `sales-performance`, `utm-options`, `assignees`, and
  detail routes are registered before the generic lead id routes.
- Frontend `CrmLeadPage` and `SalesPerformancePage` share `BookingForm`, a
  stepper covering trip/dates, travellers and primary traveller, add-ons,
  deductibles, and a payment summary with total selling, cost, and margin.

## Trip catalogue

### Domain

- `entities/trip.entity.ts` — `Trip` product aggregate:
  - enums for operated-by, visibility, lifecycle, trip type, departure mode,
    itinerary mode, and day kind;
  - validates title, normalized slug, optional trip code, publish version,
    description/summary limits, destination structure, start/end destination
    consistency, itinerary days and ordered day components, and
    inclusion/exclusion lists;
  - stores destination snapshots (`cityId`, name, country, region), the
    day-by-day itinerary, hero media, vibe/FOMO fields, reviews, optional trip
    captain snapshot, FAQs, an Editor.js content block, and UUID product id;
  - validates day components: at most 30 per day with unique ids, stay/activity
    names, transfer endpoints among trip destinations with travel time and
    mode, and meal lists with optional notes;
  - validates content blocks: unique ids, block type, object data, and the
    block-count and serialized-size caps;
  - validates media URLs, 0–5 vibe rating, FOMO count bounds, review ratings and
    limits, captain contact data, and FAQ limits;
  - `tripDayLabel` derives `Start Day` / `Day N` / `End Day`;
  - `updateDetails` merges partial updates and preserves omitted fields.
- `repositories/trip.repository.ts` — save/update/find/list, slug/code uniqueness
  checks, and paginated search.

### Application

- `use-cases/trips/trip.use-cases.ts`:
  - `CreateTripUseCase` generates the UUID, checks slug/code uniqueness, resolves
    destination city ids through `CityRepository`, `CountryRepository`, and
    `RegionRepository`, generates missing itinerary day and day-component ids,
    and saves;
  - `UpdateTripUseCase` loads the trip, checks uniqueness, resolves changed
    destinations, applies `updateDetails`, and saves;
  - `GetTripUseCase` and `ListTripsUseCase` expose read models with pagination;
  - draft saves can omit later-step fields; UI step validation happens before
    the shared save call.

### Infrastructure

- `models/trip.models.ts` — `trips` collection with nested destination,
  itinerary-day and day-component, hero-media, vibe/FOMO, review, captain, and
  FAQ schemas plus a Mixed Editor.js content field, unique slug index, partial
  unique trip-code index, updated-at index, and lifecycle/visibility index.
- `mappers/trip.mapper.ts` — explicit nested field mapping plus fallbacks for
  older trip documents created before media/vibe/social fields existed, so
  Mongoose subdocument internals never leak into API responses.
- `repositories/mongoose-trip.repository.ts` — CRUD/read operations, escaped
  regex search across title/slug/code/destination fields, duplicate-key
  mapping, and uniqueness helpers.

### Presentation

- `schemas/trip.schemas.ts` — create/update/step payloads, destination ids,
  itinerary day and day-component inputs, Editor.js content blocks,
  inclusion/exclusion arrays, and list query filters.
- `controllers/trip.controller.ts` — list, detail, create, and update handlers.
- `routes/internal.routes.ts` — `/internal/trips` routes guarded by
  `internal.trips.read` / `internal.trips.manage`.
- Frontend `TripEditorPage` orchestrates eight steps: product, setup/destinations,
  itinerary, inclusions/exclusions, media, vibe/FOMO, reviews/captain/FAQ, and
  preview/publish. `MediaStep`, `VibeMeterStep`, `ReviewsFaqStep`, and
  `TripPreviewStep` are standalone components. Product Detail embeds
  `ContentBlockEditor`, an Editor.js canvas with paragraph, heading, list,
  checklist, quote, and divider tools; its JSON is saved with the trip and
  rendered in the preview. `ItineraryStep` exposes the
  day-by-day component builder: stay and activity options load from Service
  Inventory, transfers use trip destinations with travel time and mode, the
  Add meal form uses checkbox selection so any or all meals become one
  component, and each component can be reordered or moved first.
  Media, review, and captain service integrations are likewise pending.

## Departures and costing

### Domain

- `entities/trip-departure.entity.ts` — `TripCosting` and `TripBatch` aggregates:
  - costing lines are accommodation (sharing enum; a custom label for `other`)
    or transport (Service Inventory vehicle id plus snapshotted name); a costing
    uses one category only and mixing them is rejected;
  - every line validates non-negative `costToUs`, `baseCost`, `slashedCost`, and
    `cost`, unique line ids, and the 50-line cap;
  - batches validate `YYYY-MM-DD` dates, forbid an end before the start, and
    default timestamps.
- `repositories/trip-costing.repository.ts` and
  `repositories/trip-batch.repository.ts` define persistence ports.

### Application

- `use-cases/departures/trip-departure.use-cases.ts`:
  - get/update general costing; update resolves transport lines against
    `ServiceInventoryRepository` and rejects missing or non-vehicle ids;
  - list/create/update/delete batches; create copies general costing when no
    lines are supplied; duplicate start/end pairs are rejected;
  - replicate copies general costing into every batch with fresh line ids.

### Infrastructure

- `models/trip-departure.models.ts` — `trip_costings` (`_id` = trip id) and
  `trip_batches` (trip id, start/end dates, unique date pair per trip) with
  nested costing-line schemas.
- `mappers/trip-departure.mapper.ts` and Mongoose repositories map explicitly.
- `main/setup-indexes.ts` and the integration harness initialize both models.

### Presentation

- `schemas/trip-departure.schemas.ts` — costing lines, batch create/update, ids.
- `controllers/trip-departure.controller.ts` — costing and batch handlers.
- `routes/internal.routes.ts` — `/internal/trips/:tripId/costing` and
  `/internal/trips/:tripId/departures` guarded by `internal.trips.*`.
- Frontend `DeparturesPage` lists trip products, shows trip details, and has
  Costing and Departures tabs. Costing supports accommodation sharing options
  and Service Inventory transport vehicles with the four cost fields; batches
  support start/end dates, dynamic costing, and replicate-to-all.

## Service inventory

### Domain

- `entities/service-inventory.entity.ts` — `ServiceInventory` aggregate for
  stays, vehicles, and activities:
  - immutable `type` with a matching required details object;
  - common name/supplier, mandatory DMS destination snapshot, description, and
    active/inactive status; no price/currency/rate-unit fields;
  - validates type enums, stay times/amenity chips/meals, vehicle
    seats/flags (types include `bike`), activity participant/difficulty bounds,
    up to 20 http(s) picture URLs for each type, and list limits;
  - `updateDetails` replaces provided fields and preserves omitted ones; a
    destination cannot be cleared.
- `repositories/service-inventory.repository.ts` — save/update/find and paginated
  search/filter port.

### Application

- `use-cases/services/service-inventory.use-cases.ts`:
  - create generates the UUID and resolves the required DMS destination through
    city/country/region repositories;
  - update loads the record, resolves a changed destination, and applies
    `updateDetails` while keeping type immutable;
  - get/list expose read models with type/status/search filters.
- `dtos/service-inventory.dto.ts` and `mappers/service-inventory.mapper.ts` map
  the domain record to its API representation.

### Infrastructure

- `models/service-inventory.models.ts` — three per-type collections
  (`service_inventory_stays`, `service_inventory_vehicles`,
  `service_inventory_activities`), each with type-specific nested schemas
  (including per-type `images`) and type/status/updated-at/destination indexes;
  a shared model map selects the collection by type.
- `repositories/mongoose-service-inventory.repository.ts` — cross-collection
  CRUD/read with regex search across names, suppliers, destinations, and
  type-specific fields; destination-id, type-detail, and media-presence
  filters; merged pagination for unfiltered lists; and a distinct
  destination-options aggregation for the filter dropdown.
- `mappers/service-inventory.mapper.ts` — explicit nested mapping to prevent
  Mongoose subdocument internals from leaking.

### Presentation

- `schemas/service-inventory.schemas.ts` — create/update/list validation for
  stays, vehicles, and activities; create requires a destination.
- `controllers/service-inventory.controller.ts` — list/detail/create/update.
- `routes/internal.routes.ts` — `/internal/service-inventory` guarded by the
  `internal.services.*` permissions.
- Frontend `ServiceInventoryPage` (internal frontend repo) provides
  Stays/Vehicles/Activities tabs; a destination dropdown, type-detail, media,
  and status filters; and an onboarding/edit modal with a required DMS
  destination picker. All forms expose multiple picture URL previews; stay
  forms store amenities as Enter-created chips and expose
  breakfast/lunch/dinner checkboxes. No form collects price, currency, rate
  unit, or vehicle registration.

## Internal access management

### Domain

- `access-control/permissions.ts` — the 16 `internal.*` permission codes, their
  descriptions, `ALL_PERMISSIONS`, `isPermission`, and `hasPermission` (honours
  the `*` wildcard).
- `value-objects/entity-code.ts` — trims, uppercases, converts whitespace to
  hyphens, validates 2–30 characters starting with a letter.
- `entities/access-validation.ts` — shared name/description/status/ID-list
  validation and timestamp checks.
- `Department` / `Designation` — code-based organization entities with
  `active/inactive` status and update methods.
- `InternalRole` — permissions validated against the catalog; `*` is allowed only
  when `isSystem`; permissions are de-duplicated and sorted.
- `InternalGroup` — bundles `roleIds`; no direct permissions.
- `InternalUser` — name, Email value object, scrypt hash, optional linked Google
  subject (`googleId`), department/designation, direct roles, groups,
  `active/inactive/suspended`, last-login timestamp; `changePasswordHash`,
  `linkGoogleAccount`, `withLastLogin`, `update`.
- Repository ports for all five aggregates.

### Application

- `InternalAccessResolver` — loads active groups, merges their role ids with
  direct roles, filters active roles, returns roles/groups and the sorted union
  of permissions.
- `InternalAccessReferenceResolver` — validates department/designation/role/group
  assignments:
  - refs must exist and be active;
  - system roles cannot be newly assigned, removed from an existing user, or put
    in groups;
  - groups cannot contain system roles.
- Auth use cases:
  - `LoginInternalUserUseCase` — generic invalid-credentials error, updates
    lastLoginAt, resolves access, signs a token.
  - `GetCurrentInternalUserUseCase` — active-user profile + permissions.
  - `ChangeInternalPasswordUseCase` — verifies current password, enforces policy.
  - `LoginWithGoogleUseCase` — verifies the Google ID token, requires a verified
    email and the allowed domain/hosted domain, links existing users by email,
    auto-provisions only the configured admin email as `SUPER_ADMIN` (roles must
    be seeded), and refuses other unprovisioned emails; issues the same JWT
    session as password login.
  - `VerifyInternalAccessTokenUseCase` — verifies the JWT, reloads the active user,
    resolves permissions; used by middleware.
- CRUD use cases:
  - `department.use-cases.ts` / `designation.use-cases.ts` — list/get/create/
    update/soft-deactivate; unique normalized codes.
  - `role.use-cases.ts` — list/get/create/update/soft-deactivate; system roles
    immutable; wildcard rejected for non-system roles; permission catalog query.
  - `group.use-cases.ts` — list/get/create/update/soft-deactivate; role ids
    validated through the reference resolver.
  - `internal-user.use-cases.ts` — list/filter, detail with department,
    designation, effective roles/groups; create (hash, unique email, validate
    refs); update (partial, self-deactivation guard, system-role protection);
    reset password; soft deactivation (self guard).
- `utils/password-policy.ts` — shared 8–128 password rule.

### Infrastructure

- `models/access.models.ts` — collections `departments`, `designations`,
  `internal_roles`, `internal_groups`, `internal_users`; unique indexes on codes
  and email; a unique partial index on `googleId`; indexes on status, name,
  department, designation, roleIds, groupIds.
- `mappers/access.mapper.ts` — document ↔ domain translation; internal user
  email is reconstructed through `Email.create`.
- Repositories:
  - `mongoose-department.repository.ts` / `mongoose-designation.repository.ts` —
    CRUD-by-update, unique code mapping, search by name/code, paginated list.
  - `mongoose-internal-role.repository.ts` — unique role code, `findByIds` for
    permission resolution, paginated list.
  - `mongoose-internal-group.repository.ts` — unique group code, `findByIds`.
  - `mongoose-internal-user.repository.ts` — unique email mapping, search by
    name/email, filters for department/designation/role/group/status, paginated
    list, update excluding `_id`/`createdAt`.
- `auth/jose-token-service.ts` — HS256 sign/verify, subject-only payload, expiry
  from `JWT_EXPIRES_IN`.
- `auth/google-auth-library-identity-verifier.ts` — verifies Google ID tokens with
  `GOOGLE_CLIENT_ID` (signature, issuer, audience, expiry) and returns the verified
  subject/email/hosted-domain/name; `isConfigured()` reflects whether the client ID
  is set.
- `database/seed/internal-access.seeder.ts` — upserts `SUPER_ADMIN`,
  `INTERNAL_ADMIN`, `MANAGER`, `VIEWER`; `ensureInternalAdmin` creates/reactivates
  the bootstrap admin without resetting its password.

### Presentation

- `middlewares/internal-auth.middleware.ts` — Bearer parsing, token verification,
  request principal, `requirePermission` (wildcard-aware), 401/403 errors; augments
  `express-serve-static-core` Request with `internalPrincipal`.
- `routes/internal.routes.ts` — password login and Google login public;
  `router.use(authenticate)`; every other route declares one permission from the
  catalog.
- Controllers/schemas — password/Google login, me, change-password; user
  CRUD/reset/deactivate; department/designation/role/group CRUD; permission
  catalog; pagination and status validation.
- Error handler maps `AuthenticationError` → 401, `ForbiddenError` → 403, and
  `ServiceUnavailableError` → 503 before conflict handling.

### Bootstrap

`src/main/seed-internal-admin.ts` loads env, seeds roles, requires
`INTERNAL_ADMIN_NAME/EMAIL/PASSWORD` (email defaults to
`pratiyush@curiomiles.com`), and ensures the super admin. It is idempotent and is
the lockout-recovery path. Google SSO can auto-provision that same admin email if
the roles already exist.

## Test map

| Concern                           | Test file                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| Email invariants                  | `tests/unit/domain/email.value-object.test.ts`                                                  |
| Registration/application rules    | `tests/unit/application/register-user.use-case.test.ts`                                         |
| Get/list use cases                | `tests/unit/application/user-queries.use-case.test.ts`                                          |
| Reference APIs + custom creates   | `tests/integration/reference.routes.test.ts`                                                    |
| Custom city update/delete/guards  | `tests/integration/reference.routes.test.ts`                                                    |
| CRM intake, reads, opportunities  | `tests/integration/crm.routes.test.ts`                                                          |
| Internal access entities/codes    | `tests/unit/domain/internal-access.test.ts`                                                     |
| IAM auth/RBAC/CRUD + denial paths | `tests/integration/internal-access.routes.test.ts`                                              |
| Google SSO login/linking/domain   | `tests/integration/internal-access.routes.test.ts`; `tests/unit/domain/internal-access.test.ts` |
| Users HTTP contract + persistence | `tests/integration/users.routes.test.ts`                                                        |
| Shared fixtures/harness           | `tests/support/`                                                                                |

When changing a module, update its section here and the corresponding rule/test
references in [business-rules.md](business-rules.md).
