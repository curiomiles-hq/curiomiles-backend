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
│   ├── repositories/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.repository.ts
│   └── errors/domain.error.ts               # transport-agnostic business errors
├── application/
│   ├── constants/permission-catalog.ts      # Permission key labels/descriptions
│   ├── dtos/{stay,supply-option,transport,activity,user,access,ref}.dto.ts
│   ├── mappers/{stay,supply-option,transport,activity,user,access}.mapper.ts
│   ├── services/{supply-option,user-reference}-validator.ts
│   ├── services/effective-permissions.ts    # combines department + designation rules
│   ├── ports/{token-service,google-identity-verifier}.port.ts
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
│   └── errors/application.error.ts          # use-case errors mapped to HTTP
├── infrastructure/
│   ├── auth/{google-auth-library-identity-verifier,jose-token-service}.ts
│   ├── config/env.ts                        # Zod-validated environment + JWT/Google SSO vars
│   ├── logging/logger.ts                    # pino factory
│   └── database/mongoose/
│       ├── connection.ts                    # connect/disconnect helpers
│       ├── object-id.ts                     # ObjectId parsing/serialization helpers
│       ├── models/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.model.ts
│       ├── mappers/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.mapper.ts
│       └── repositories/mongoose-{stay,supply-option,transport,activity,user,department,designation,permission-rule}.repository.ts
├── presentation/http/
│   ├── controllers/{auth,stay,transport,activity,supply-option,user,department,designation,permission}.controller.ts
│   ├── schemas/{auth,stay,transport,activity,supply-option,user,access}.schemas.ts
│   ├── routes/{api,stay,transport,activity,supply-option,user,department,designation,permission}.routes.ts
│   └── middlewares/{auth,error-handler,not-found}.middleware.ts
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
│   └── migrate-ids-to-mongodb-ids.ts        # Legacy custom ids → MongoDB ObjectId _id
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
middleware, and the controllers (`AuthController`, `StayController`,
`TransportController`, `ActivityController`, `SupplyOptionController`,
`UserController`, `DepartmentController`, `DesignationController`,
`PermissionController`), then `createApp` injects them into the API router. No
other layer instantiates adapters. New modules extend the container and router.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, `LOG_LEVEL`, `JWT_SECRET`,
  `JWT_EXPIRES_IN`, `GOOGLE_CLIENT_ID`, `GOOGLE_ALLOWED_DOMAIN`, and
  `GOOGLE_ADMIN_EMAIL`. Invalid configuration fails fast at startup; production
  rejects the built-in development `JWT_SECRET`.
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
  subdocuments with `url`, `tag`, and optional `alt`.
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
- Photo URLs (stay photos, transport `photoUrl`, and activity `photos`) are
  stored as strings; the future media service will supply the gallery used by
  these forms (each form currently opens a media-gallery placeholder dialog
  instead of accepting pasted URLs).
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
- Authentication is enforced by the backend: Google ID tokens are verified and
  exchanged for HS256 JWT access tokens; every `/api/v1` route except
  `POST /auth/google` requires a Bearer token. Permission-based RBAC visibility
  remains frontend-only; the API stores permission rules and resolves effective
  permissions via the union of department and designation rules.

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
Architecture layering decision and ADR-0002 records using MongoDB `_id` as the
sole primary identifier.
