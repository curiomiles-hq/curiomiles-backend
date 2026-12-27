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
│   ├── repositories/{stay,supply-option,transport,activity,user}.repository.ts
│   └── errors/domain.error.ts               # transport-agnostic business errors
├── application/
│   ├── dtos/{stay,supply-option,transport,activity,user}.dto.ts
│   ├── mappers/{stay,supply-option,transport,activity,user}.mapper.ts
│   ├── services/supply-option-validator.ts  # validates option ids by category
│   ├── ports/id-generator.port.ts
│   ├── use-cases/stays/{list,create,update}-stay.use-case.ts
│   ├── use-cases/stays/{list-stay-options,create-amenity}.use-case.ts
│   ├── use-cases/transports/{list,create,update}-transport.use-case.ts
│   ├── use-cases/activities/{list,create,update}-activity.use-case.ts
│   ├── use-cases/supply-options/{list,create,update,delete}-supply-option.use-case.ts
│   ├── use-cases/users/{list,create,update}-user.use-case.ts
│   └── errors/application.error.ts          # use-case errors mapped to HTTP
├── infrastructure/
│   ├── config/env.ts                        # Zod-validated environment
│   ├── logging/logger.ts                    # pino factory
│   ├── id/crypto-id-generator.ts            # UUID id generator
│   └── database/mongoose/
│       ├── connection.ts                    # connect/disconnect helpers
│       ├── models/{stay,supply-option,transport,activity,user}.model.ts
│       ├── mappers/{stay,supply-option,transport,activity,user}.mapper.ts
│       └── repositories/mongoose-{stay,supply-option,transport,activity,user}.repository.ts
├── presentation/http/
│   ├── controllers/{stay,transport,activity,supply-option,user}.controller.ts
│   ├── schemas/{stay,transport,activity,supply-option,user}.schemas.ts
│   ├── routes/{api,stay,transport,activity,supply-option,user}.routes.ts
│   └── middlewares/{error-handler,not-found}.middleware.ts
├── main/
│   ├── container.ts                         # ports → adapters → use cases
│   ├── app.ts                               # Express app factory (testable)
│   ├── server.ts                            # Bootstrap + graceful shutdown
│   ├── supply-option-seed.ts                # Standard option seeds (all categories)
│   ├── seed-stays-sample.ts                 # Sample options + stays seed
│   ├── seed-transports-sample.ts            # Sample transports seed
│   ├── seed-activities-sample.ts            # Sample activities seed
│   ├── seed-users-sample.ts                 # Sample internal users seed
│   ├── migrate-stays-to-option-ids.ts       # Legacy stay names → option ids
│   ├── migrate-transports-to-option-ids.ts  # Legacy transport enums → option ids
│   └── migrate-activities-to-option-ids.ts  # Legacy activity categories → option ids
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

`src/main/container.ts` constructs `MongooseStayRepository`,
`MongooseSupplyOptionRepository`, `MongooseTransportRepository`,
`MongooseActivityRepository`, `MongooseUserRepository`, `CryptoIdGenerator`,
stay/option/transport/activity/supply-option/user use cases, `StayController`,
`TransportController`, `ActivityController`, `SupplyOptionController`, and
`UserController`, then `createApp` injects the controllers into the API router.
No other layer instantiates adapters. New modules extend the container and
router.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, and `LOG_LEVEL`. Invalid
  configuration fails fast at startup.
- `src/infrastructure/logging/logger.ts` creates pino (pretty in development).
- `GET /health` reports service status without touching the database.
- Errors are logged by `createErrorHandler`; responses never leak stack traces.

## Data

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
  12 stays for Himachal, Ladakh, Spiti, and Uttarakhand. Legacy name-based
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
  `designation`, and `department` (captured per user for future
  department/designation-level access control). `npm run seed:users-sample`
  upserts 6 sample users.

## Testing

- Unit tests (`tests/unit/`) cover config and
  `Stay`/`Transport`/`Activity`/`User` entity validation without I/O.
- Integration tests (`tests/integration/`) use Supertest against `createApp`
  and an in-memory MongoDB (`mongodb-memory-server`) for stays, transports,
  activities, supply options, and users routes.
- `tests/support/` is available for shared fakes/fixtures as features grow.

## Decisions

See [decisions/README.md](decisions/README.md). ADR-0001 records the Clean
Architecture layering decision.
