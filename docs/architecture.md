# Architecture

The Curiomiles backend is a single Node.js + TypeScript service exposing a
versioned REST API (`/api/v1`) for the website and internal tools, backed by
MongoDB.

It follows **Clean Architecture**: business rules live in the center, frameworks
and storage live at the edge, and the dependency arrow always points inward.

## Goals

- Keep business rules independent of Express, Mongoose, and MongoDB so they can
  be tested and reused by HTTP handlers, internal tools, jobs, or CLIs.
- Make adapters replaceable (the current persistence adapter is Mongoose; the
  port is `UserRepository`).
- Keep one composition root so dependencies are explicit and greppable.
- Fail fast on invalid configuration and return a consistent error envelope.

## Layers

```mermaid
flowchart TB
    subgraph Outer["Delivery and adapters"]
        P["presentation/http<br/>controllers · routes · schemas · middleware"]
        I["infrastructure<br/>Mongoose · scrypt · UUID · env · pino"]
    end

    M["main<br/>composition root · app factory · server"]

    subgraph Core["Application core"]
        A["application<br/>use cases · ports · DTOs"]
        D["domain<br/>entities · value objects · repository ports"]
    end

    M --> P
    M --> I
    M --> A
    P --> A
    I --> A
    I --> D
    A --> D
```

Arrows mean **depends on**. `main` is the only module allowed to depend on
everything. `domain` depends on nothing outside itself.

| Layer            | Responsibility                                                      | May import               | Must not import                                             |
| ---------------- | ------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------- |
| `domain`         | Entities, value objects, invariants, repository interfaces, errors  | Nothing outside `domain` | application, infrastructure, presentation, main, frameworks |
| `application`    | Use-case orchestration, application ports, DTOs, mapping, errors    | `domain`                 | infrastructure, presentation, main                          |
| `infrastructure` | Adapters: Mongoose repositories, scrypt hasher, UUIDs, env, logging | `domain`, `application`  | presentation, main                                          |
| `presentation`   | Express controllers/routes, Zod schemas, HTTP error mapping         | `application`, `domain`  | infrastructure, main                                        |
| `main`           | Composition root, Express app factory, bootstrap, shutdown          | All layers               | —                                                           |

### Enforcement

The dependency rule is enforced by `import/no-restricted-paths` zones in
[`eslint.config.js`](../eslint.config.js). Violating an inward-to-outward import
fails `npm run lint`. See
[ADR-0001](decisions/0001-clean-architecture-layering.md).

## Module map

```text
src/
├── domain/
│   ├── entities/{user,fresh-lead,opportunity}.entity.ts
│   ├── value-objects/{email,slug}.value-object.ts
│   ├── models/reference-data.ts            # Region/Country/Currency/City read models
│   ├── repositories/                       # user, reference, CRM, trip ports
│   └── errors/domain.error.ts
├── application/
│   ├── use-cases/users/                    # register, get by id, list
│   ├── use-cases/reference/                # region/country/city/currency queries + custom CRUD
│   ├── use-cases/crm/                      # lead intake/list + opportunity create/list
│   ├── use-cases/trips/                    # trip create/get/list/update
│   ├── use-cases/services/                 # service inventory create/get/list/update
│   ├── ports/                              # PasswordHasher, IdGenerator
│   ├── dtos/ · mappers/                    # user, reference, CRM, trips, services
│   ├── utils/pagination.ts                 # page/limit normalization + meta
│   └── errors/application.error.ts         # Validation/Conflict/NotFound/Forbidden
├── infrastructure/
│   ├── database/mongoose/
│   │   ├── models/reference.models.ts · crm.models.ts · trip.models.ts · service-inventory.models.ts
│   │   ├── repositories/                   # reference, custom reference, CRM, trip, service inventory repositories
│   │   ├── mappers/ · utils/
│   │   └── connection.ts
│   ├── crypto/scrypt-password-hasher.ts    # PasswordHasher adapter
│   ├── id/crypto-id-generator.ts           # UUID adapter
│   ├── config/env.ts                       # Zod-validated environment
│   └── logging/logger.ts                   # pino factory
├── presentation/http/
│   ├── controllers/{user,reference,crm,trip,service-inventory}.controller.ts
│   ├── routes/{api,user,reference,crm}.routes.ts · internal.routes.ts
│   ├── schemas/{user,reference,crm,trip,service-inventory}.schemas.ts
│   └── middlewares/{error-handler,not-found}.middleware.ts
├── main/
│   ├── container.ts                        # Ports → adapters → use cases
│   ├── app.ts                              # Express app factory (testable)
│   ├── server.ts                           # Bootstrap + graceful shutdown
│   ├── setup-indexes.ts                    # Sync app-owned indexes (not reference)
│   ├── seed-crm-sample.ts                  # Optional CRM demo data
│   ├── seed-spd-sample.ts                  # Optional sales-performance demo data
│   └── seed-service-inventory-sample.ts    # Optional stay/vehicle/activity demo data
└── server.ts                               # Vercel serverless entrypoint
```

## Runtime request flow

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Express router
    participant Ctl as UserController
    participant Z as Zod schema
    participant UC as RegisterUserUseCase
    participant Dom as User / Email
    participant H as ScryptPasswordHasher
    participant Repo as MongooseUserRepository
    participant DB as MongoDB

    C->>R: POST /api/v1/users
    R->>Ctl: create()
    Ctl->>Z: parse body
    Z-->>Ctl: validated input
    Ctl->>UC: execute(input)
    UC->>Dom: validate email / name / password
    UC->>Repo: findByEmail(email)
    Repo->>DB: findOne
    UC->>H: hash(password)
    UC->>Dom: User.create(...)
    UC->>Repo: save(user)
    Repo->>DB: insertOne
    UC-->>Ctl: UserDTO
    Ctl-->>C: 201 { data }
```

Errors flow back through Express 5's promise-aware error handling into the
central error middleware, which maps application/domain errors to HTTP statuses
(see below).

## Error mapping

| Source                            | HTTP | Code                                                                                                   |
| --------------------------------- | ---- | ------------------------------------------------------------------------------------------------------ |
| `ZodError` (body/query/params)    | 400  | `VALIDATION_ERROR`                                                                                     |
| `DomainError` / `ValidationError` | 400  | Domain-specific code (e.g. `CITY_COUNTRY_MISMATCH`)                                                    |
| `NotFoundError`                   | 404  | Resource-specific code (e.g. `CITY_NOT_FOUND`)                                                         |
| `AuthenticationError`             | 401  | `AUTHENTICATION_REQUIRED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`, `ACCOUNT_INACTIVE`                  |
| `ForbiddenError`                  | 403  | `ACCESS_DENIED`, `SYSTEM_ROLE_NOT_ASSIGNABLE`, `SYSTEM_ROLE_IMMUTABLE`, SSO domain/provisioning errors |
| `ServiceUnavailableError`         | 503  | `SSO_NOT_CONFIGURED`, `SSO_BOOTSTRAP_ROLES_MISSING`                                                    |
| `ConflictError`                   | 409  | Resource-specific code (e.g. `CURRENCY_ALREADY_EXISTS`)                                                |
| Unknown error                     | 500  | `INTERNAL_SERVER_ERROR`                                                                                |

## Persistence

- The domain `User` is separate from the Mongoose model (`UserDocument`).
- The connection URL and database name are configured separately
  (`MONGODB_URL`, `MONGODB_DB_NAME`); the adapter passes the name as Mongoose's
  `dbName` option.
- Domain-generated UUIDs are stored as MongoDB `_id` strings; no ObjectId
  casting.
- `email` has a unique index, providing defense in depth for BR-003. The adapter
  translates MongoDB duplicate-key error `11000` into `ConflictError`.
- `createdAt` / `updatedAt` are stored as dates and serialized as ISO strings.
- The repository sort is `createdAt` descending, `_id` ascending for stable
  pagination.
- App accounts are stored in `app_users`. The Atlas database's pre-existing
  `users` collection is unrelated and is never read, modified, or dropped.

## Reference data and city destinations

Cities are the destination records; there is no separate `destinations`
collection. The app reads the geographic reference dataset and writes additions
only to app-owned collections. See
[ADR-0002](decisions/0002-read-only-reference-data.md) and
[ADR-0006](decisions/0006-cities-as-destinations.md).

| Collection                                             | Ownership   | Access                                   |
| ------------------------------------------------------ | ----------- | ---------------------------------------- |
| `regions`, `countries`, `currencies`, `cities`         | Reference   | Read-only                                |
| `custom_regions`, `custom_currencies`, `custom_cities` | Application | Read + create; cities also update/delete |
| `app_users`                                            | Application | Register / read via existing user API    |

```mermaid
flowchart LR
    subgraph Ref["Read-only reference"]
        REG[(regions)]
        COU[(countries)]
        CUR[(currencies)]
        CIT[(cities)]
    end

    subgraph Owned["App-owned"]
        CREG[(custom_regions)]
        CCUR[(custom_currencies)]
        CCIT[(custom_cities)]
    end

    subgraph Ports["Domain repository ports"]
        RR[RegionRepository]
        CR[CountryRepository]
        CURP[CurrencyRepository]
        CIR[CityRepository]
    end

    REG --> RR
    CREG --> RR
    COU --> CR
    CUR --> CURP
    CCUR --> CURP
    CIT --> CIR
    CCIT --> CIR

    RR --> APP[Reference and city use cases]
    CR --> APP
    CURP --> APP
    CIR --> APP
    APP -->|create/update/delete| CCIT
```

### Read merging

- Region and currency lists merge reference + custom documents in memory (small
  bounded sets) and sort by name/id before paginating.
- City lists use a `$unionWith` aggregation with the same filter against
  `custom_cities`, then sort/skip/limit; totals are counted in both collections.
- Every merged result carries `source: "reference" | "custom"`.
- Country reads are reference-only.
- Custom regions have `countryCount = 0`; countries cannot be reassigned to them.
  Custom cities derive `region`/`subregion` from their existing country.
- Only `source: "custom"` cities can be updated or deleted; reference city
  writes fail with `REFERENCE_CITY_READ_ONLY`.

### Custom city creation flow

```mermaid
sequenceDiagram
    participant C as Client
    participant Ctl as CityController
    participant UC as CreateCityUseCase
    participant CR as CountryRepository
    participant Repo as MongooseCityRepository
    participant DB as custom_cities

    C->>Ctl: POST /api/v1/cities
    Ctl->>UC: execute(validated input)
    UC->>CR: findById(country)
    CR-->>UC: country (region/subregion)
    UC->>UC: validate name + coordinates
    UC->>Repo: create(custom city)
    Repo->>DB: insertOne
    UC-->>Ctl: CityDTO (source: custom)
    Ctl-->>C: 201 { data }
```

### Nearby cities

`GET /cities/near` converts the radius into latitude/longitude deltas (handling
antimeridian wrap), matches a bounding box, unions `custom_cities`, computes
Haversine distance in aggregation, filters by the exact radius, and sorts by
distance. No field or index is added to the read-only `cities` collection. See
[ADR-0003](decisions/0003-nearby-cities-haversine.md).

### Indexes

App-owned indexes are created from the Mongoose schemas and synchronized with
`npm run setup:indexes` (which never touches reference indexes):

- `custom_regions`: `type`, `parent`.
- `custom_cities`: `country`, `region`, `subregion`, `name`, `admin1`.
- `custom_currencies`: `_id` is the code.

## CRM context

The CRM slice separates public lead capture from internal pipeline work.

```mermaid
flowchart LR
    SRC[Any lead source] -->|POST /api/v1/crm/leads| INTAKE[CrmLeadIntakeController]
    INTAKE --> CREATE[CreateFreshLeadUseCase]
    CREATE --> LEAD[FreshLead]
    LEAD --> LEADS[(crm_fresh_leads)]

    INT[Internal CRM UI] -->|Bearer + crm.read| LIST[ListFreshLeadsUseCase]
    LIST --> LEADS
    INT -->|Bearer + crm.read| UTM[ListFreshLeadUtmOptionsUseCase]
    UTM --> LEADS
    INT -->|Bearer + crm.read| PERF[GetSalesPerformanceUseCase]
    PERF --> LEADS
    INT -->|Bearer + crm.manage| OPP[CreateOpportunityUseCase]
    OPP --> OPPM[(crm_opportunities)]
    INT -->|Bearer + crm.read| OPLIST[ListOpportunitiesUseCase]
    OPLIST --> OPPM
```

- `POST /api/v1/crm/leads` is public by design so external forms, ads, partners,
  and landing pages can submit leads. It validates the nested `leadData` shape,
  generates a UUID through `IdGenerator`, defaults `autoLeadCreationTime`, and
  writes only to `crm_fresh_leads`.
- Internal CRM reads require `internal.crm.read`; lead edits, activity threads,
  notes, bookings, assignment changes, and opportunity creation require
  `internal.crm.manage`.
- Fresh leads are sorted newest first with standard pagination. Status and
  hot-lead state live on the lead; age is computed per request using
  Fresh/Warm/Aging/Stale/Cold buckets. The list query supports free-text,
  date-range, status, hot, assignee, and exact UTM-field filters; a separate
  read aggregates distinct stored UTM values for the UI dropdowns. The Sales
  Performance Dashboard reads an all-time aggregate over the same lead
  collection, combining lead assignment/won state with booking destination,
  author, count, and revenue.
- The workspace stores assigned-salesperson snapshots, sales profile data,
  activity entries, notes, and trip/service bookings inside the lead document.
  Trip bookings may map a catalogue product and snapshot its title and code.
- `CreateOpportunityUseCase` accepts an optional `leadId`; when present, the lead
  must be assigned before an opportunity can be created.
- The CRM sample seeder is idempotent by fixed UUID and writes only to
  `crm_fresh_leads` and `crm_opportunities`.
- Public lead intake is intentionally unauthenticated; rate limiting and
  anti-spam protection remain an operational hardening item.

## Trip catalogue context

The trip catalogue is an internal product-building slice backed by the
app-owned `trips` collection.

```mermaid
flowchart LR
    UI[Trip Catalogue UI] -->|Bearer + trips.read| TRIPS[TripController]
    UI -->|Bearer + trips.manage| TRIPS
    TRIPS --> UC[Create / Get / List / Update Trip Use Cases]
    UC --> ENTITY[Trip]
    ENTITY --> TRIPDB[(trips)]
    UC -->|city/country/region lookups| DMS[(cities · custom_cities · countries · regions)]
```

- Reads require `internal.trips.read`; create and update require
  `internal.trips.manage`.
- A trip product uses the UUID stored as `_id` and returned as `productId`.
  Slugs are unique and trip codes are unique when present.
- Destination inputs reference DMS city ids. The use cases resolve each city and
  snapshot its name, country, and region into the trip, so historical trip data
  stays readable without extra joins.
- The domain validates primary/start/end destination consistency, enum fields,
  day structure and ordered day components, inclusion/exclusion limits,
  hero-media URLs, vibe/FOMO ranges, review/FAQ limits, and the optional
  trip-captain snapshot.
- Hero media is currently entered as direct http(s) image URLs; the Media Library
  picker will replace that input. Reviews and trip captains are manually entered
  snapshots until Review Management and Trip Captain services exist.
- Product Detail stores an Editor.js content block (paragraphs, headings, lists,
  checklists, quotes, dividers) for Notion-style long-form trip copy. The block
  ids, types, object data, count, and serialized size are validated by the
  domain; the preview renders the blocks as read-only text.
- Stay, transfer, activity, and meal components are persisted inside each
  itinerary day in array order. Stays and activities may reference Service
  Inventory ids, transfers connect two trip destinations with travel time and
  mode, and meals record breakfast/lunch/dinner with an optional note.
- The trip editor saves the full current form to the same API for draft and
  continue actions. Step completeness is enforced in the UI; the API allows
  drafts with later-step data omitted. Step 8 previews the assembled trip and
  offers Publish or Save as Draft.

## Service inventory context

The service inventory is an app-owned catalogue of bookable components used by
trip building.

```mermaid
flowchart LR
    UI[Service Inventory UI] -->|Bearer + services.read| SVC[ServiceInventoryController]
    UI -->|Bearer + services.manage| SVC
    SVC --> UC[Create / Get / List / Update Service Inventory Use Cases]
    UC --> ENTITY[ServiceInventory]
    ENTITY --> DB[(service_inventory_stays · service_inventory_vehicles · service_inventory_activities)]
    UC -->|destination lookup| DMS[(cities · custom_cities · countries · regions)]
```

- Records are split across per-type collections: `service_inventory_stays`,
  `service_inventory_vehicles`, and `service_inventory_activities`. Each
  document keeps a `type` discriminator and a matching details object. Vehicle
  types include `bike`.
- Common fields cover name, supplier, a required DMS destination snapshot,
  description, and active/inactive status. Service inventory does not store
  price, currency, or rate unit.
- Stays, vehicles, and activities each accept up to 20 http(s) picture URLs in
  their details object; stays also carry meals and amenity chips.
- Reads require `internal.services.read`; onboarding and edits require
  `internal.services.manage`.
- Search covers name, supplier, destination, and type-specific identifiers.
  Type-scoped queries hit one collection; unfiltered lists merge the three and
  sort by updated-at.
- The sample seeder is idempotent by fixed UUID and writes each record to its
  type-specific collection. The one-off migration command
  `npm run migrate:service-inventory` copies legacy `service_inventory` records
  into the new collections without deleting the source.

## Departures and costing context

Departures & Costing turns a trip product into dated batches with priced
accommodation and transport options.

```mermaid
flowchart LR
    UI[Departures & Costing UI] -->|Bearer + trips.read| DEP[TripDepartureController]
    UI -->|Bearer + trips.manage| DEP
    DEP --> UC[Costing and Batch Use Cases]
    UC --> TRIP[Trip]
    UC --> COST[(trip_costings)]
    UC --> BATCH[(trip_batches)]
    UC -->|vehicle validation| INV[(service_inventory_vehicles)]
```

- `trip_costings` holds one general costing document per trip (`_id` = trip id)
  with up to 50 accommodation/transport lines.
- `trip_batches` holds departure date ranges per trip and each batch's own
  costing lines. Creating a batch copies the general costing; batches can be
  dynamically edited; replication overwrites every batch with the current
  general lines.
- Transport costing lines reference Service Inventory vehicles, validated by
  the use cases through the service inventory repository.
- Reads use `internal.trips.read`; writes use `internal.trips.manage`. There is
  no separate permission code for departures.

## Internal access management (RBAC)

Internal staff identities are separate from website users. See
[Security](security.md) and [ADR-0004](decisions/0004-internal-rbac.md).

| Collection        | Purpose                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `internal_users`  | Staff accounts: name, email, password hash, linked Google subject, department/designation, direct roles, groups, status, last login |
| `departments`     | Department directory with unique codes                                                                                              |
| `designations`    | Designation directory with unique codes                                                                                             |
| `internal_roles`  | Permission sets; `SUPER_ADMIN` is the only system role                                                                              |
| `internal_groups` | Role bundles assignable to users                                                                                                    |
| `app_users`       | Website accounts (existing user API; website auth comes later)                                                                      |

The pre-existing Atlas `users` collection is never read or written.

### Login and guarded requests

```mermaid
sequenceDiagram
    participant U as Staff client
    participant C as InternalAuthController
    participant UC as LoginInternalUserUseCase
    participant URepo as InternalUserRepository
    participant H as ScryptPasswordHasher
    participant R as InternalAccessResolver
    participant T as JoseTokenService
    participant M as Auth middleware
    participant G as requirePermission

    U->>C: POST /internal/auth/login
    C->>UC: execute(email, password)
    UC->>URepo: findByEmail
    UC->>H: verify(password, hash)
    UC->>URepo: update(lastLoginAt)
    UC->>R: resolve(roles, groups)
    UC->>T: sign(user.id)
    UC-->>C: token + profile + permissions
    C-->>U: 200

    U->>M: GET /internal/... (Bearer token)
    M->>T: verify(token)
    M->>URepo: findById + status check
    M->>R: resolve effective permissions
    M->>G: check required permission
    G-->>U: continue or 403 ACCESS_DENIED
```

### Google SSO flow

```mermaid
sequenceDiagram
    participant U as Staff client
    participant GIS as Google Identity Services
    participant C as InternalAuthController
    participant UC as LoginWithGoogleUseCase
    participant V as GoogleIdentityVerifier
    participant URepo as InternalUserRepository
    participant R as InternalAccessResolver
    participant T as JoseTokenService

    U->>GIS: sign in with Google
    GIS-->>U: ID token (credential)
    U->>C: POST /internal/auth/google { idToken }
    C->>UC: execute(idToken)
    UC->>V: verify signature/issuer/audience/expiry
    V-->>UC: verified identity
    UC->>UC: require verified email + allowed domain/hd
    UC->>URepo: findByEmail
    alt existing active user
        UC->>URepo: link googleId if new, update lastLoginAt
    else configured admin email, roles seeded
        UC->>URepo: create SUPER_ADMIN user with googleId
    else unprovisioned
        UC-->>C: 403 SSO_ACCOUNT_NOT_PROVISIONED
    end
    UC->>R: resolve permissions
    UC->>T: sign(user.id)
    UC-->>C: token + profile
    C-->>U: 200
```

`GOOGLE_CLIENT_ID` is public configuration; no client secret is used. The
`googleId` column is uniquely indexed (partial index) and never exposed.

### Authorization model

- A **role** owns permission codes from the `internal.*` catalog.
- A **group** owns roles.
- A **user** has direct roles and groups; effective permissions are the union of
  direct active roles and roles from active groups.
- Inactive roles/groups grant nothing; inactive users cannot log in or use
  tokens.
- `SUPER_ADMIN` has `*`, is seeded only, and cannot be created, updated,
  deactivated, assigned to users, or assigned to groups through the API.
- Every internal route except login declares exactly one required permission
  (`requirePermission`); missing/invalid tokens fail 401, missing permissions 403.

### Module map

```text
src/
├── domain/
│   ├── access-control/permissions.ts       # Permission catalog + wildcard
│   ├── entities/{department,designation,internal-role,internal-group,internal-user}.entity.ts
│   ├── entities/access-validation.ts       # Shared status/name/ID validation
│   ├── repositories/{department,designation,internal-role,internal-group,internal-user}.repository.ts
│   └── value-objects/entity-code.ts        # Uppercase unique codes
├── application/
│   ├── services/internal-access.resolver.ts           # Effective permissions
│   ├── services/internal-access-reference.resolver.ts # Cross-entity assignment checks
│   ├── ports/{token-service,google-identity-verifier}.port.ts
│   ├── use-cases/internal-access/          # password + Google auth, users, departments, designations, roles, groups
│   ├── utils/password-policy.ts
│   └── dtos/ · mappers/internal-access.*
├── infrastructure/
│   ├── auth/jose-token-service.ts          # HS256 JWT adapter
│   ├── auth/google-auth-library-identity-verifier.ts # Google ID-token verification
│   ├── database/mongoose/models/access.models.ts
│   ├── database/mongoose/mappers/access.mapper.ts
│   ├── database/mongoose/repositories/mongoose-{department,designation,internal-*}.repository.ts
│   └── database/seed/internal-access.seeder.ts
├── presentation/http/
│   ├── middlewares/internal-auth.middleware.ts  # authenticate + requirePermission
│   ├── controllers/internal-{auth,user,org,policy}.controller.ts
│   ├── schemas/internal-access.schemas.ts
│   └── routes/internal.routes.ts
└── main/
    └── seed-internal-admin.ts              # Bootstrap roles + super admin
```

### Bootstrap

`npm run seed:internal-admin` upserts the default roles and creates/reactivates
the bootstrap super admin from `INTERNAL_ADMIN_NAME`, `INTERNAL_ADMIN_EMAIL`, and
`INTERNAL_ADMIN_PASSWORD`. It does not reset an existing password and is the
lockout-recovery path. JWT settings come from `JWT_SECRET` and
`JWT_EXPIRES_IN`. Google SSO comes from `GOOGLE_CLIENT_ID`,
`GOOGLE_ALLOWED_DOMAIN`, and `GOOGLE_ADMIN_EMAIL`.

## Composition root

`src/main/container.ts` constructs adapters and injects them into use cases,
then injects use cases into controllers. No other layer instantiates adapters.
Adding a module means extending this container and the API router.

## Entry points

- `src/main/server.ts` — long-running process for local development and
  container hosting: loads `.env` when present, connects MongoDB, listens on
  `PORT`, and shuts down gracefully.
- `src/server.ts` — Vercel serverless entrypoint. Vercel detects Express from a
  `server`, `app`, or `index` file at the root or in `src/`, then invokes the
  default-exported app as a single function. It caches one MongoDB connection
  per warm instance and waits for it through `beforeApiRoutes` before serving
  `/api/v1`; `/health` does not wait for the database.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, `LOG_LEVEL`, `JWT_SECRET`
  (minimum 32 characters), `JWT_EXPIRES_IN`, `GOOGLE_CLIENT_ID`,
  `GOOGLE_ALLOWED_DOMAIN`, and `GOOGLE_ADMIN_EMAIL` with Zod at startup.
- `.env` is optional; process environment is supported.
- `src/infrastructure/logging/logger.ts` creates a pino logger; development uses
  `pino-pretty`, other environments emit JSON.
- `pino-http` logs requests. `helmet` sets security headers; CORS origins are
  configured by `CORS_ORIGIN`.
- `GET /health` reports liveness; it does not check MongoDB.

## Quality strategy

| Layer          | Test style                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| domain         | Pure unit tests for value objects/invariants (`User`, `Email`, `Slug`)                                                                |
| application    | Unit tests with in-memory `UserRepository` and deterministic fakes                                                                    |
| infrastructure | Covered through HTTP integration tests against `mongodb-memory-server`                                                                |
| presentation   | HTTP integration tests with Supertest for users, reference data, custom-city CRUD, CRM, trips, service inventory, and internal access |
| internal IAM   | Entity/unit tests; integration tests for login, permissions, CRUD, and denial paths                                                   |
| architecture   | ESLint import boundaries; `tsc` strict mode; Prettier formatting                                                                      |

## Decisions

See [`docs/decisions/`](decisions/README.md). Significant, hard-to-reverse
choices get an ADR; accepted ADRs are superseded, never edited.
