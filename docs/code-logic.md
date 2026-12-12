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
and `DestinationReferenceResolver`; injects them into use cases; injects use
cases into the user, reference, and destination controllers. This is the only
place adapters are instantiated.

### `src/main/app.ts`

`createApp` receives env, logger, and container and applies middleware in order:
helmet → CORS → JSON body parser (1 MB) → pino-http → `/health` → `/api/v1` →
404 → error handler. Exported separately so integration tests can run without a
listening server.

### `src/main/server.ts`

- Optionally loads `.env`, validates env, creates logger, connects MongoDB, builds
  container/app, and listens on `PORT`.
- Graceful shutdown on `SIGINT`/`SIGTERM`: closes the HTTP server, disconnects
  MongoDB, exits 0; force-exits after 10 seconds.
- Startup failures log to stderr and exit 1.

### Operational scripts

- `src/main/setup-indexes.ts` — connects, calls `syncIndexes()` on `destinations`
  and the three `custom_*` models, then disconnects. It never touches reference
  indexes.
- `src/main/seed-destinations.ts` — looks up real cities in the reference data
  for a fixed sample list, builds valid `Destination` entities, and upserts with
  `$setOnInsert` so reruns are idempotent. It writes only to `destinations`.

## Destination management

### Domain

- `src/domain/entities/destination.entity.ts` — `Destination` aggregate:
  - normalizes name/slug/description/images/tags/status;
  - validates finite WGS84 coordinates;
  - stores timestamps;
  - `update(changes)` re-applies all invariants and bumps `updatedAt`, keeping
    `slug` stable unless a new one is supplied.
  - It does **not** validate that references exist; that needs repositories and
    belongs to the application resolver.
- `src/domain/value-objects/slug.value-object.ts` — accent stripping, lowercase,
  non-alphanumerics → hyphens, 2–100 chars, `INVALID_SLUG`.
- `src/domain/models/reference-data.ts` — read models for `Region`, `Country`,
  `Currency`, `City` (plus `CityWithDistance`, `DataSource`).
- Repository ports: `destination`, `region`, `country`, `currency`, `city`,
  `pagination`.

### Application

- `utils/pagination.ts` — clamps `page`/`limit`, builds `{total, page, limit,
totalPages}`.
- Reference use cases (grouped per aggregate):
  - `region.use-cases.ts` — list, get, list countries, create custom region.
  - `country.use-cases.ts` — list, get, list country cities.
  - `city.use-cases.ts` — list, get detail, nearby, create custom city.
  - `currency.use-cases.ts` — list, get, create custom currency.
- `services/destination-reference.resolver.ts` — the cross-aggregate guard:
  - country must exist;
  - optional city must exist and `city.country === country.id`;
  - region defaults to `country.region`, must exist and be a continent;
  - subregion defaults to `country.subregion`, must exist, be a subregion, and
    have `parent === region.id`;
  - `lat`/`lng` must come as a pair and fall back city → country.
- Destination use cases:
  - `create-destination.use-case.ts` — resolve references, normalize/check slug
    uniqueness, build entity, save.
  - `get-destination.use-case.ts` — 404 `DESTINATION_NOT_FOUND`.
  - `list-destinations.use-case.ts` — maps filters + pagination.
  - `update-destination.use-case.ts` — loads current, derives new
    region/subregion when the country changes unless explicitly overridden,
    re-resolves references, re-checks slug uniqueness, updates.
  - `delete-destination.use-case.ts` — hard delete; 404 if absent.

### Infrastructure

- `models/reference.models.ts`:
  - read-only models for `regions`, `countries`, `currencies`, `cities`;
  - write models for `custom_regions`, `custom_currencies`, `custom_cities`.
- `models/destination.model.ts` — `destinations` schema with GeoJSON point,
  timestamps, and indexes (unique slug; country/region/subregion/city/status/tags;
  2dsphere location).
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
  - `create` writes only `custom_cities`.
- `repositories/mongoose-destination.repository.ts` — create/update/find/list/
  delete; duplicate slug errors map to `DESTINATION_SLUG_ALREADY_EXISTS`.
- `mappers/reference.mapper.ts`, `mappers/destination.mapper.ts` — translate
  persistence documents to domain models/DTOs without leaking Mongoose types.

### Presentation

- `schemas/reference.schemas.ts` — query/body validation for all reference
  endpoints and custom creates; `limit` max 100, nearby radius max 1000.
- `schemas/destination.schemas.ts` — create/update/list validation, lat/lng pair
  refinements, non-empty update check.
- `controllers/reference.controller.ts` — `RegionController`, `CountryController`,
  `CityController`, `CurrencyController`; parse inputs and delegate.
- `controllers/destination.controller.ts` — CRUD; delete returns 204.
- `routes/reference.routes.ts` — `/near` is registered before `/:id`; region and
  country sub-resource routes are registered before their `/:id` route.
- `routes/destination.routes.ts` — POST/GET/GET:id/PATCH:id/DELETE:id.
- `routes/api.routes.ts` — mounts all routers under `/api/v1`.

## Internal access management

### Domain

- `access-control/permissions.ts` — the 10 `internal.*` permission codes, their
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
| Slug/destination invariants       | `tests/unit/domain/destination.entity.test.ts`                                                  |
| Registration/application rules    | `tests/unit/application/register-user.use-case.test.ts`                                         |
| Get/list use cases                | `tests/unit/application/user-queries.use-case.test.ts`                                          |
| Reference APIs + custom creates   | `tests/integration/reference.routes.test.ts`                                                    |
| Destination CRUD + validation     | `tests/integration/destinations.routes.test.ts`                                                 |
| Internal access entities/codes    | `tests/unit/domain/internal-access.test.ts`                                                     |
| IAM auth/RBAC/CRUD + denial paths | `tests/integration/internal-access.routes.test.ts`                                              |
| Google SSO login/linking/domain   | `tests/integration/internal-access.routes.test.ts`; `tests/unit/domain/internal-access.test.ts` |
| Users HTTP contract + persistence | `tests/integration/users.routes.test.ts`                                                        |
| Shared fixtures/harness           | `tests/support/`                                                                                |

When changing a module, update its section here and the corresponding rule/test
references in [business-rules.md](business-rules.md).
