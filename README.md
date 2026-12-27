# Curiomiles Backend

Backend for Curiomiles, built with Clean Architecture on Express 5 and MongoDB.
The base scaffold provides configuration, logging, database connection, error
handling, tests, and server/Vercel entrypoints. Feature modules are the
**Supply Catalogue — Stays** (`/api/v1/supply/stays`), **Transport**
(`/api/v1/supply/transports`), **Activities** (`/api/v1/supply/activities`),
**Supply Options** (`/api/v1/supply/options`), and **Users** (`/api/v1/users`)
APIs.

## Tech stack

- Node.js ≥ 24, TypeScript (ESM), Express 5
- MongoDB via Mongoose 9
- Zod for validation, pino for structured logging
- Vitest + Supertest for tests
- ESLint (architecture boundaries + types), Prettier, Husky + lint-staged

## Architecture

```
request → route/controller (presentation)
        → use case (application)
        → entity / repository port (domain)
        → Mongoose adapter (infrastructure)
        → MongoDB
```

The dependency rule is enforced by ESLint `import/no-restricted-paths` zones in
`eslint.config.js`:

- `domain` depends on nothing
- `application` depends on `domain`
- `infrastructure` and `presentation` depend inward on `domain`/`application`
- `main` is the composition root and may depend on everything

See [`docs/architecture.md`](docs/architecture.md) for details.

## Project structure

```
src/
├── domain/
│   ├── entities/stay.entity.ts            # Stay invariants + validation
│   ├── entities/supply-option.entity.ts   # Supply option masters (all categories)
│   ├── entities/transport.entity.ts       # Transport invariants + validation
│   ├── entities/activity.entity.ts        # Activity invariants + validation
│   ├── entities/user.entity.ts            # User invariants + validation
│   ├── repositories/{stay,supply-option,transport,activity,user}.repository.ts
│   └── errors/domain.error.ts
├── application/
│   ├── dtos/{stay,supply-option,transport,activity,user}.dto.ts
│   ├── mappers/{stay,supply-option,transport,activity,user}.mapper.ts
│   ├── services/supply-option-validator.ts
│   ├── ports/id-generator.port.ts
│   ├── use-cases/stays/{list,create,update}-stay.use-case.ts
│   ├── use-cases/stays/{list-stay-options,create-amenity}.use-case.ts
│   ├── use-cases/transports/{list,create,update}-transport.use-case.ts
│   ├── use-cases/activities/{list,create,update}-activity.use-case.ts
│   ├── use-cases/supply-options/{list,create,update,delete}-supply-option.use-case.ts
│   ├── use-cases/users/{list,create,update}-user.use-case.ts
│   └── errors/application.error.ts
├── infrastructure/
│   ├── config/env.ts
│   ├── logging/logger.ts
│   ├── id/crypto-id-generator.ts
│   └── database/mongoose/
│       ├── connection.ts
│       ├── models/{stay,supply-option,transport,activity,user}.model.ts
│       ├── mappers/{stay,supply-option,transport,activity,user}.mapper.ts
│       └── repositories/mongoose-{stay,supply-option,transport,activity,user}.repository.ts
├── presentation/http/
│   ├── controllers/{stay,transport,activity,supply-option,user}.controller.ts
│   ├── schemas/{stay,transport,activity,supply-option,user}.schemas.ts
│   ├── routes/{api,stay,transport,activity,supply-option,user}.routes.ts
│   └── middlewares/{error-handler,not-found}.middleware.ts
├── main/
│   ├── container.ts   # dependency wiring
│   ├── app.ts         # Express app factory (used by tests too)
│   ├── server.ts      # bootstrap + graceful shutdown
│   ├── supply-option-seed.ts              # standard option masters (all categories)
│   ├── seed-stays-sample.ts               # sample options + stays
│   ├── seed-transports-sample.ts          # sample transports
│   ├── seed-activities-sample.ts          # sample activities
│   ├── seed-users-sample.ts               # sample users
│   ├── migrate-stays-to-option-ids.ts     # legacy stay names → option ids
│   ├── migrate-transports-to-option-ids.ts
│   └── migrate-activities-to-option-ids.ts
└── server.ts          # Vercel serverless entrypoint (default-exports the app)

tests/
├── unit/              # entity + config unit tests
└── integration/       # HTTP tests against the app + in-memory MongoDB

docs/                  # living documentation (see docs/README.md)
```

## Getting started

Requirements: Node.js ≥ 24, npm, and MongoDB on `localhost:27017` — either an
existing local server or Docker.

```bash
npm install
cp .env.example .env        # adjust if needed
npm run db:up               # optional: start MongoDB with Docker
npm run seed:stays-sample         # seed 12 sample stays
npm run seed:transports-sample    # seed 6 sample transports
npm run seed:activities-sample    # seed sample activities
npm run seed:users-sample         # seed sample users
npm run dev
```

The service listens on `PORT` (default `4000`). Verify:

```bash
curl http://localhost:4000/health
curl "http://localhost:4000/api/v1/supply/stays?page=1&limit=9"
```

## Environment variables

See `.env.example`. Variables are validated at startup by
`src/infrastructure/config/env.ts`.

| Variable          | Required | Default       | Notes                                    |
| ----------------- | -------- | ------------- | ---------------------------------------- |
| `NODE_ENV`        | no       | `development` | `development` enables pretty logs        |
| `PORT`            | no       | `4000`        |                                          |
| `MONGODB_URL`     | yes      | —             | Connection URL without the database name |
| `MONGODB_DB_NAME` | yes      | —             | Database name                            |
| `CORS_ORIGIN`     | no       | `*`           | Comma-separated origin list              |
| `LOG_LEVEL`       | no       | `info`        | pino level                               |

## Scripts

| Script                               | Purpose                                 |
| ------------------------------------ | --------------------------------------- |
| `npm run dev`                        | Start with tsx watch                    |
| `npm run build`                      | Compile to `dist/`                      |
| `npm start`                          | Run the compiled server                 |
| `npm run typecheck`                  | Type-check without emitting             |
| `npm run lint` / `lint:fix`          | ESLint                                  |
| `npm run format` / `format:check`    | Prettier                                |
| `npm test`                           | All Vitest tests                        |
| `npm run test:unit`                  | Unit tests                              |
| `npm run test:integration`           | Integration tests                       |
| `npm run test:watch`                 | Vitest watch mode                       |
| `npm run test:coverage`              | Coverage report                         |
| `npm run db:up` / `db:down`          | Start/stop MongoDB via Docker Compose   |
| `npm run seed:stays-sample`          | Seed option masters + sample stays      |
| `npm run seed:transports-sample`     | Seed sample transports                  |
| `npm run seed:activities-sample`     | Seed sample activities                  |
| `npm run seed:users-sample`          | Seed sample users                       |
| `npm run migrate:stays-options`      | Migrate legacy stays to option ids      |
| `npm run migrate:transports-options` | Migrate legacy transports to option ids |
| `npm run migrate:activities-options` | Migrate legacy activities to option ids |

## API

Base path: `/api/v1`.

- `GET /health` → `200` with `{ status, service, timestamp, uptime }`.
- `GET /supply/options` → all option groups (`stayTypes`, `hotelCategories`,
  `roomOptions`, `amenities`, `transportKinds`, `transportDrivenBy`,
  `activityCategories`).
- `POST /supply/options` → create an option in a category (`201`).
- `PATCH /supply/options/:id` → rename an option (`200`, `404
SUPPLY_OPTION_NOT_FOUND`, `409 SUPPLY_OPTION_NAME_TAKEN`).
- `DELETE /supply/options/:id` → delete an unused option (`200`, `409
SUPPLY_OPTION_IN_USE` when referenced).
- `GET /supply/stays/options` → option masters (`types`, `hotelCategories`,
  `roomOptions`, `amenities`) for stay forms and filters.
- `POST /supply/stays/amenities` → create (or reuse) a custom amenity in
  `supply_options`.
- `GET /supply/stays` → paginated stay list with filters (`page`, `limit`, `q`,
  `destination`, `location`, `typeId`, `hotelCategoryId`, `starRating`,
  `status`, `roomOptionIds`, `amenityIds`) and `meta` including destination and
  location `facets`. Stay responses resolve option ids to `{ id, name }`.
- `POST /supply/stays` → create a stay with option ids (`201`).
- `PATCH /supply/stays/:id` → update a stay (`200`, `404 STAY_NOT_FOUND`).
- `GET /supply/transports` → paginated transport list with filters (`page`,
  `limit`, `q`, `kindId`, `drivenById`). Responses resolve option ids to
  `{ id, name }`.
- `POST /supply/transports` → create a transport with option ids (`201`).
- `PATCH /supply/transports/:id` → update a transport (`200`,
  `404 TRANSPORT_NOT_FOUND`).
- `GET /supply/activities` → paginated activity list with filters (`page`,
  `limit`, `q`, `destination`, `categoryId`, `durationMinutes`) and destination
  `facets`. Durations are stored in minutes (`240` Half Day, `480` Full Day) and
  the category resolves to `{ id, name }`.
- `POST /supply/activities` → create an activity with a category option id
  (`201`).
- `PATCH /supply/activities/:id` → update an activity (`200`,
  `404 ACTIVITY_NOT_FOUND`).
- `GET /users` → paginated user list with filters (`page`, `limit`, `q`,
  `department`, `designation`) and department/designation `facets`.
- `POST /users` → onboard a user (`201`; duplicate email → `409
USER_EMAIL_TAKEN`).
- `PATCH /users/:id` → update a user (`200`, `404 USER_NOT_FOUND`).
- Unknown routes → `404` `ROUTE_NOT_FOUND`.
- Invalid payloads → `400 VALIDATION_ERROR`.

See [`docs/api.md`](docs/api.md) for request/response shapes.

## Deployment (Vercel)

The API deploys as a single Vercel Function. Vercel detects Express from
`src/server.ts` (entrypoint names `server`, `app`, or `index` at the repo root
or in `src/`, with a direct `express` import) and invokes the default-exported
app. `vercel.json` pins the Express preset. `src/server.ts` lazily caches one
MongoDB connection per warm function instance and waits for it before `/api/v1`
requests.

1. Import the repository and keep **Build Command** / **Output Directory**
   empty.
2. Set `MONGODB_URL`, `MONGODB_DB_NAME`, and `CORS_ORIGIN` in Project Settings →
   Environment Variables.
3. Allow Vercel's egress in MongoDB Atlas Network Access.
4. Redeploy after env changes.

`src/main/server.ts` remains the long-running entry for local development and
container hosting.

## Adding a feature

1. Add domain entities/value objects/repository ports in `src/domain/`.
2. Add use cases and DTOs/mappers in `src/application/`.
3. Add Mongoose models/repositories or other adapters in `src/infrastructure/`.
4. Add controllers/schemas/routes in `src/presentation/http/`.
5. Wire adapters and use cases in `src/main/container.ts` and mount routes in
   `src/main/app.ts`.
6. Add unit/integration tests and update the documents in [`docs/`](docs/README.md).

## Documentation

- [Architecture](docs/architecture.md) — layers, module map, entry points
- [Business rules](docs/business-rules.md) — numbered rules and error codes
- [Code logic](docs/code-logic.md) — module-by-module behavior
- [API reference](docs/api.md) — endpoints and error shapes
- [Decisions (ADRs)](docs/decisions/README.md) — architecture decisions

The project skill
[`.claude/skills/curiomiles-docs/SKILL.md`](.claude/skills/curiomiles-docs/SKILL.md)
and [`CLAUDE.md`](CLAUDE.md) require these documents to be updated with every
coding change.
