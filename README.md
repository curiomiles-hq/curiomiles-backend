# Curiomiles Backend

Main backend service for the Curiomiles website and internal tools. Built with
**Clean Architecture** on Node.js + TypeScript.

## Tech stack

| Concern          | Choice                                               |
| ---------------- | ---------------------------------------------------- |
| Runtime          | Node.js 24 (ESM)                                     |
| Language         | TypeScript 5.9 (strict)                              |
| HTTP             | Express 5                                            |
| Database         | MongoDB 8 via Mongoose 9                             |
| Validation       | Zod 4                                                |
| Logging          | Pino + pino-http                                     |
| Password hashing | Node built-in `scrypt` (no native dependency)        |
| Testing          | Vitest + Supertest + mongodb-memory-server           |
| Quality          | ESLint 9 (flat config), Prettier, Husky, lint-staged |

## Architecture

The dependency rule: **inner layers never know about outer layers.**

```
┌─────────────────────────────────────────────────────────────┐
│  main/ (composition root)                                   │
│  Wires ports to adapters, builds the Express app, boots it  │
├─────────────────────────────────────────────────────────────┤
│  presentation/ (HTTP)          infrastructure/ (adapters)   │
│  controllers, routes,           Mongoose repositories,      │
│  schemas, error mapping         scrypt hasher, id generator │
├─────────────────────────────────────────────────────────────┤
│  application/                                               │
│  use cases, DTOs, ports (repository is in domain),          │
│  application errors                                         │
├─────────────────────────────────────────────────────────────┤
│  domain/                                                    │
│  entities, value objects, repository interfaces,            │
│  domain errors — zero framework imports                     │
└─────────────────────────────────────────────────────────────┘
```

- **domain** — enterprise rules (`User`, `Email`, `UserRepository` port).
- **application** — orchestration (`RegisterUserUseCase`, DTO mapping, ports for
  hashing/ids).
- **infrastructure** — implementations of the ports (Mongoose, scrypt, UUIDs,
  env parsing, pino).
- **presentation** — Express controllers/routes/Zod schemas/error middleware.
- **main** — composition root; the only place that knows every layer.

The rule is **enforced in CI** by `import/no-restricted-paths` in
`eslint.config.js` — importing an outer layer from an inner one fails lint.

### Request flow

```
HTTP request
  → route
  → controller (Zod validation)
  → use case
  → domain entity / repository port
  → Mongoose adapter
  → MongoDB
```

## Project structure

```
src/
├── domain/
│   ├── entities/user.entity.ts
│   ├── value-objects/email.value-object.ts
│   ├── repositories/user.repository.ts
│   └── errors/domain.error.ts
├── application/
│   ├── use-cases/users/{register-user,get-user-by-id,list-users}.use-case.ts
│   ├── ports/{password-hasher,id-generator}.port.ts
│   ├── dtos/user.dto.ts
│   ├── mappers/user.mapper.ts
│   └── errors/application.error.ts
├── infrastructure/
│   ├── config/env.ts
│   ├── crypto/scrypt-password-hasher.ts
│   ├── id/crypto-id-generator.ts
│   ├── logging/logger.ts
│   └── database/mongoose/
│       ├── connection.ts
│       ├── models/user.model.ts
│       ├── mappers/user.mapper.ts
│       └── repositories/mongoose-user.repository.ts
├── presentation/http/
│   ├── controllers/user.controller.ts
│   ├── routes/{api,user}.routes.ts
│   ├── schemas/user.schemas.ts
│   └── middlewares/{error-handler,not-found}.middleware.ts
├── main/
│   ├── container.ts   # dependency wiring
│   ├── app.ts         # Express app factory (used by tests too)
│   └── server.ts      # bootstrap + graceful shutdown
└── server.ts          # Vercel serverless entrypoint (default-exports the app)

tests/
├── unit/              # use cases + value objects (no DB)
├── integration/       # HTTP API against in-memory MongoDB
└── support/           # in-memory repository + fakes
```

## Getting started

Requirements: Node.js ≥ 24, npm, and MongoDB on `localhost:27017` — either an
existing local install or the bundled Docker service (requires Docker Desktop).

```bash
npm install
cp .env.example .env

# Only if MongoDB is not already running locally:
npm run db:up        # starts MongoDB 8 on localhost:27017

npm run dev          # http://localhost:4000
```

Health check:

```bash
curl http://localhost:4000/health
```

## API

Health is at `/health`; all business endpoints are under `/api/v1`. Full
contracts, examples, pagination, data ownership, and attribution are in
[`docs/api.md`](docs/api.md).

| Area                 | Endpoints                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Users                | `POST /users`, `GET /users`, `GET /users/:id`                                                                                                                                                                                                                            |
| Regions              | `GET /regions`, `GET /regions/:id`, `GET /regions/:id/countries`, `POST /regions`                                                                                                                                                                                        |
| Countries            | `GET /countries`, `GET /countries/:id`, `GET /countries/:id/cities`                                                                                                                                                                                                      |
| Cities               | `GET /cities`, `GET /cities/near`, `GET /cities/:id`, `POST /cities`, `PATCH /cities/:id`, `DELETE /cities/:id`                                                                                                                                                          |
| Currencies           | `GET /currencies`, `GET /currencies/:id`, `POST /currencies`                                                                                                                                                                                                             |
| CRM                  | `POST /crm/leads` (public intake); `/internal/crm/leads` (filtered list/detail/update, activities, notes, bookings), `/internal/crm/leads/utm-options`, `/internal/crm/sales-performance`, `/internal/crm/assignees`, `/internal/crm/opportunities`                      |
| Trips                | `/internal/trips` (list/detail/create/update), product UUIDs, Editor.js content blocks, DMS destinations, day-by-day itinerary with ordered stay/transfer/activity/meal components, inclusions/exclusions, hero media, vibe/FOMO, reviews, trip captain, FAQ             |
| Service inventory    | `/internal/service-inventory` (list/detail/create/update) for stays, vehicles (including bikes), and activities with required DMS destinations and per-type media                                                                                                        |
| Departures & costing | `/internal/trips/:tripId/costing` and `/internal/trips/:tripId/departures` for general costing, departure batches, dynamic per-batch costing, and replicate-to-all                                                                                                       |
| Internal tools       | `POST /internal/auth/login`, `POST /internal/auth/google`, `GET /internal/auth/me`, `POST /internal/auth/change-password`, `GET /internal/permissions`, CRUD `/internal/users`, `/internal/departments`, `/internal/designations`, `/internal/roles`, `/internal/groups` |

List endpoints default to 20 items (max 100) and return `{ data, meta }`. City
search is a case-insensitive name prefix; nearby results are sorted by distance.
`POST /regions`, `POST /cities`, and `POST /currencies` add app-owned custom
records; reference cities can be edited or deleted only through their custom
counterparts. The reference collections are never modified.

All `/internal/*` routes except login require an `Authorization: Bearer <token>`
header. See [Internal tools access](#internal-tools-access-rbac).

Create a user:

```bash
curl -X POST http://localhost:4000/api/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"correct-horse"}'
```

Success responses are `{ "data": ... }` (lists also include `meta`). Errors are:

```json
{
  "error": {
    "code": "USER_EMAIL_ALREADY_EXISTS",
    "message": "A user with this email already exists."
  }
}
```

Validation errors additionally include `details[]`.

Create a custom city, which appears alongside the reference cities used as
destinations in the internal tools:

```bash
curl -X POST http://localhost:4000/api/v1/cities \
  -H 'Content-Type: application/json' \
  -d '{"name":"Testville","country":"FR","lat":48.9,"lng":2.2,"admin1":"Île-de-France"}'
```

`PATCH /cities/:id` and `DELETE /cities/:id` accept custom city ids only.
Attempts to modify a reference city return `403 REFERENCE_CITY_READ_ONLY`.

Send a fresh lead from any external source:

```bash
curl -X POST http://localhost:4000/api/v1/crm/leads \
  -H 'Content-Type: application/json' \
  -d '{
    "leadData": {
      "leadInfo": {
        "name": "Aarav Mehta",
        "phoneNumber": "+91 98765 43210",
        "destination": "Maldives",
        "email": "aarav.mehta@example.com"
      },
      "leadSource": {
        "leadSourceUrl": "https://curiomiles.com/honeymoon/maldives",
        "leadSourcePosition": "Hero enquiry form"
      },
      "leadUtmSource": {
        "utmSource": "google",
        "utmMedium": "cpc",
        "utmCampaign": "honeymoon-maldives-2027",
        "utmTerm": "maldives honeymoon package",
        "utmId": "utm_8f21",
        "ad": "Maldives Honeymoon",
        "adId": "ad_4012",
        "adName": "Overwater Villa Escape",
        "campaignId": "cmp_7710",
        "campaignName": "Maldives Honeymoon 2027",
        "campaignType": "search"
      }
    }
  }'
```

The API generates a UUID, sets `autoLeadCreationTime` when omitted, and stores the
lead in `crm_fresh_leads`. Internal users read it via
`GET /api/v1/internal/crm/leads` with `internal.crm.read`.

Internal users with `internal.crm.manage` can update lead information, source and
UTM attribution, status/hot state, assign an active salesperson, maintain the
customer/sales profile, append activity and note threads, and create trip or
service bookings against the lead. Lead age is derived as Fresh (0–24h), Warm
(1–3 days), Aging (3–7 days), Stale (7–14 days), or Cold (14+ days). An opportunity
with a `leadId` requires the lead to have an assigned salesperson first.

## Scripts

| Script                              | Purpose                                                        |
| ----------------------------------- | -------------------------------------------------------------- |
| `npm run dev`                       | Watch mode with tsx                                            |
| `npm run build`                     | Compile to `dist/`                                             |
| `npm start`                         | Run the compiled server                                        |
| `npm run typecheck`                 | `tsc --noEmit` over source + tests                             |
| `npm run lint`                      | ESLint (includes layer-boundary rules)                         |
| `npm run format`                    | Prettier write                                                 |
| `npm test`                          | All tests                                                      |
| `npm run test:unit`                 | Unit tests only (fast, no DB)                                  |
| `npm run test:integration`          | HTTP tests with in-memory MongoDB                              |
| `npm run test:coverage`             | Coverage report (V8)                                           |
| `npm run db:up` / `db:down`         | Start/stop local MongoDB via Docker                            |
| `npm run setup:indexes`             | Sync app-owned MongoDB indexes                                 |
| `npm run seed:crm-sample`           | Seed sample CRM leads and opportunities                        |
| `npm run seed:spd-sample`           | Enrich CRM samples for Sales Performance Dashboard             |
| `npm run seed:service-inventory`    | Seed sample stays, vehicles, and activities                    |
| `npm run migrate:service-inventory` | Copy legacy `service_inventory` rows into per-type collections |
| `npm run seed:internal-admin`       | Seed internal roles + bootstrap admin                          |

The first integration run downloads a MongoDB binary for
`mongodb-memory-server`; it is cached for subsequent runs.

## Environment variables

See `.env.example`.

| Variable                | Required | Default                    | Notes                                        |
| ----------------------- | -------- | -------------------------- | -------------------------------------------- |
| `NODE_ENV`              | no       | `development`              | `development` enables pretty logs            |
| `PORT`                  | no       | `4000`                     |                                              |
| `MONGODB_URL`           | yes      | —                          | Connection URL without the database name     |
| `MONGODB_DB_NAME`       | yes      | —                          | Database name                                |
| `CORS_ORIGIN`           | no       | `*`                        | Comma-separated origin list                  |
| `LOG_LEVEL`             | no       | `info`                     | pino level                                   |
| `JWT_SECRET`            | yes      | —                          | ≥32 characters; signs internal access tokens |
| `JWT_EXPIRES_IN`        | no       | `8h`                       | Internal access-token lifetime               |
| `GOOGLE_CLIENT_ID`      | no       | —                          | Empty disables Google SSO (503)              |
| `GOOGLE_ALLOWED_DOMAIN` | no       | `curiomiles.com`           | Google Workspace domain allowed to sign in   |
| `GOOGLE_ADMIN_EMAIL`    | no       | `pratiyush@curiomiles.com` | Auto-provisioned Google super admin          |

`INTERNAL_ADMIN_NAME`, `INTERNAL_ADMIN_EMAIL`, and `INTERNAL_ADMIN_PASSWORD` are
read only by `npm run seed:internal-admin`.

Environment variables are validated with Zod at startup (`src/infrastructure/config/env.ts`).

## Deployment (Vercel)

The API deploys as a single Vercel Function. Vercel detects Express from
`src/server.ts` (zero-config entrypoint names are `server`, `app`, or `index`,
at the repository root or in `src/`) and invokes the default-exported app per
request. The entrypoint must import `express` directly for detection to match.
`vercel.json` pins the Express framework preset; no output directory, rewrites,
or `public/` folder are needed.

1. Import the repository into Vercel. Keep **Build Command** and **Output
   Directory** empty in Project Settings so they do not override the Express
   preset.
2. Add the environment variables above in **Project Settings → Environment
   Variables**. `MONGODB_URL`, `MONGODB_DB_NAME`, and `JWT_SECRET` are required
   at runtime; set `CORS_ORIGIN` to the deployed frontend origin(s).
3. Allow connections from Vercel in MongoDB Atlas (Network Access). Vercel
   functions use dynamic egress IPs.
4. Deploy. `/health` is served by the same function and does not require the
   database.

`src/server.ts` caches one MongoDB connection per warm function instance and
waits for it before serving `/api/v1` requests. Local development
(`npm run dev`) and container hosting (`npm start`) continue to use the
long-running bootstrap in `src/main/server.ts`.

## Reference data and destinations

The geographic reference dataset is imported into MongoDB ahead of the app:

| Collection                                               | Documents | Access                                                      |
| -------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `regions`                                                | 31        | Read-only: 7 continents + 24 subregions                     |
| `countries`                                              | 252       | Read-only                                                   |
| `currencies`                                             | 181       | Read-only                                                   |
| `cities`                                                 | 172,220   | Read-only; every city is a destination in the tools         |
| `custom_regions` / `custom_currencies` / `custom_cities` | grows     | App-owned additions; custom cities support CRUD             |
| `crm_fresh_leads`                                        | grows     | Public lead intake; internal read                           |
| `crm_opportunities`                                      | grows     | Internal CRM opportunity creation and read                  |
| `trips`                                                  | grows     | Internal trip catalogue products, destinations, itineraries |
| `trip_costings`                                          | grows     | One general costing document per trip                       |
| `trip_batches`                                           | grows     | Departure date ranges with per-batch costing lines          |
| `service_inventory_stays`                                | grows     | Stay inventory for trip building                            |
| `service_inventory_vehicles`                             | grows     | Vehicle inventory (including bikes) for trip building       |
| `service_inventory_activities`                           | grows     | Activity inventory for trip building                        |
| `app_users`                                              | grows     | Website accounts (existing user API; website auth later)    |
| `internal_users`                                         | grows     | Internal staff accounts managed through IAM                 |

- There is **no `destinations` collection**. Cities are the destination records.
- Reference collections are **never modified** by the API. Re-importing the
  dataset does not touch `custom_*` or `app_users`.
- The Atlas database also has a pre-existing unrelated `users` collection. The
  app does not read or write it; app accounts live in `app_users`.
- Custom additions are merged into region/currency/city reads and marked
  `source: "custom"`. Custom cities can be updated and deleted; reference cities
  return `403 REFERENCE_CITY_READ_ONLY` for writes.
- Custom cities derive their region/subregion from an existing country. Custom
  regions are display/tagging records with `countryCount: 0`.
- Reference and custom city search is prefix-based. Nearby search uses a
  bounding box + Haversine calculation.
- Fresh leads are stored in `crm_fresh_leads`; opportunity records are stored in
  `crm_opportunities`. The public lead endpoint intentionally does not require a
  token, so deploy it behind rate limiting/anti-spam controls.

Run once per environment (app-owned collections only):

```bash
npm run setup:indexes
npm run seed:crm-sample   # optional: 10 leads + 2 opportunities
npm run seed:spd-sample   # optional: demo assignments, won leads, and 9 bookings
npm run seed:service-inventory   # optional: stays, vehicles, and activities
```

`seed:spd-sample` is idempotent. It creates demo salespeople Priya Sharma and
Arjun Rao (without a usable login password), assigns the seeded leads across the
admin and demo salespeople, marks four leads won, and adds trip/service bookings
with destination revenue so the SPD dashboard and lead buckets are populated.

The commands use `MONGODB_URL` and `MONGODB_DB_NAME`, so point `.env` at the
local or Atlas database before running them.

## Internal tools access (RBAC)

Internal staff identities are separate from website users:

- `internal_users` — staff accounts, password/Google login, department/designation, direct roles, groups, status
- `departments` / `designations` — organization directory with unique codes
- `internal_roles` — permission sets from the `internal.*` catalog
- `internal_groups` — role bundles for easier assignment
- `app_users` — website accounts, untouched by internal IAM

Seed the default roles and the first super admin:

```bash
INTERNAL_ADMIN_NAME="Super Admin" \
INTERNAL_ADMIN_EMAIL="pratiyush@curiomiles.com" \
INTERNAL_ADMIN_PASSWORD="a-long-password" \
npm run seed:internal-admin
```

This is idempotent and is also the lockout-recovery path. It seeds `SUPER_ADMIN`,
`INTERNAL_ADMIN`, `MANAGER`, and `VIEWER`; the super admin has wildcard access and
cannot be assigned through the API. Every `/internal/*` route except login
requires a Bearer token and an explicit permission; missing/invalid tokens return
401 and missing permissions return 403.

### Google SSO

Internal staff can sign in with Google:

1. Create a **Web application** OAuth client in Google Cloud Console.
2. Add the internal frontend origin(s) to Authorized JavaScript origins.
3. Set `GOOGLE_CLIENT_ID` in `.env` (leave empty to disable SSO with 503).
4. The frontend gets a Google ID token via Google Identity Services and sends it:

```bash
curl -X POST http://localhost:4000/api/v1/internal/auth/google \
  -H 'Content-Type: application/json' \
  -d '{"idToken":"<google-credential>"}'
```

Only verified `@curiomiles.com` Google accounts are accepted. Existing internal
users are linked on first login. `pratiyush@curiomiles.com`
(`GOOGLE_ADMIN_EMAIL`) is auto-provisioned as `SUPER_ADMIN` if roles are seeded;
all other staff must be created by an admin first. The response is the same JWT
session as password login.

The full model, permission catalog, SSO details, and hardening gaps are in
[`docs/security.md`](docs/security.md),
[ADR-0004](docs/decisions/0004-internal-rbac.md), and
[ADR-0005](docs/decisions/0005-google-sso-id-token.md). Website authentication and
user management will be built later and should not reuse `internal_users`.

## Data attribution

The reference dataset requires attribution:

| Data                            | Source                                  | License   |
| ------------------------------- | --------------------------------------- | --------- |
| Cities, admin divisions         | GeoNames via `cities.json`              | CC BY 4.0 |
| Countries, currencies           | annexare/Countries via `countries-list` | MIT       |
| Subregions, country coordinates | mledoze/countries via `world-countries` | ODbL 1.0  |

Credit [GeoNames](https://www.geonames.org/) (CC BY 4.0) in the product's
about/credits page and any public API documentation. The ODbL is share-alike for
derived databases; review the terms before redistributing the dataset or a
database built from it. See [`docs/api.md`](docs/api.md#data-attribution) for
license links.

## Adding a feature (e.g. Projects)

1. **Domain** — `src/domain/entities/project.entity.ts`,
   `src/domain/repositories/project.repository.ts`.
2. **Application** — `src/application/use-cases/projects/*` plus DTO/mapper.
3. **Infrastructure** — Mongoose model/mapper/repository implementing the port.
4. **Presentation** — Zod schema, controller, route; mount it in
   `src/presentation/http/routes/api.routes.ts`.
5. **Main** — wire the use cases/controller in `src/main/container.ts`.
6. **Tests** — unit tests with an in-memory repository; integration test for the
   HTTP route.

The ESLint boundary rules will flag any attempt to import an outer layer from an
inner one.

## Documentation

Living documentation lives in [`docs/`](docs/README.md):

- [API reference](docs/api.md) — endpoint contracts, examples, data ownership, attribution
- [Business rules](docs/business-rules.md) — numbered rules, error codes, enforcement, tests
- [Architecture](docs/architecture.md) — layers, dependency rule, flows, decisions
- [Code logic](docs/code-logic.md) — module-by-module behavior
- [Security](docs/security.md) — JWT/RBAC model, bootstrap, hardening gaps
- [Decisions (ADRs)](docs/decisions/README.md) — significant technical decisions

The project skill
[`.claude/skills/curiomiles-docs/SKILL.md`](.claude/skills/curiomiles-docs/SKILL.md)
and [`CLAUDE.md`](CLAUDE.md) require these documents to be updated with every
coding change.

## Notes

- Internal tools authentication/authorization is implemented (JWT + RBAC). The
  geographic read APIs remain public. The custom reference write endpoints
  (`POST/PATCH/DELETE`) are also currently public and must be protected before
  the website or its APIs are exposed publicly.
- Passwords are stored as `scrypt` hashes (`scrypt$salt$key`) via
  `PasswordHasher`, never in plaintext, and never returned by the API.
- Graceful shutdown closes the HTTP server and MongoDB connection on
  `SIGINT`/`SIGTERM`.
