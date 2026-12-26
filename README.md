# Curiomiles Backend

Base backend scaffold for Curiomiles, built with Clean Architecture. It contains
only the shared foundation — configuration, logging, MongoDB connection, the
Express app with a health check, error handling, tests, and server/Vercel
entrypoints. Product features and routes are added on top.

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
│   └── errors/domain.error.ts
├── application/
│   └── errors/application.error.ts
├── infrastructure/
│   ├── config/env.ts
│   ├── logging/logger.ts
│   └── database/mongoose/connection.ts
├── presentation/
│   └── http/middlewares/{error-handler,not-found}.middleware.ts
├── main/
│   ├── app.ts         # Express app factory (used by tests too)
│   └── server.ts      # bootstrap + graceful shutdown
└── server.ts          # Vercel serverless entrypoint (default-exports the app)

tests/
├── unit/              # config unit tests
├── integration/       # HTTP tests against the base app
└── support/           # shared test helpers (add as features grow)

docs/                  # living documentation (see docs/README.md)
```

## Getting started

Requirements: Node.js ≥ 24, npm, and MongoDB on `localhost:27017` — either an
existing local server or Docker.

```bash
npm install
cp .env.example .env        # adjust if needed
npm run db:up               # optional: start MongoDB with Docker
npm run dev
```

The service listens on `PORT` (default `4000`). Verify:

```bash
curl http://localhost:4000/health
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

| Script                            | Purpose                               |
| --------------------------------- | ------------------------------------- |
| `npm run dev`                     | Start with tsx watch                  |
| `npm run build`                   | Compile to `dist/`                    |
| `npm start`                       | Run the compiled server               |
| `npm run typecheck`               | Type-check without emitting           |
| `npm run lint` / `lint:fix`       | ESLint                                |
| `npm run format` / `format:check` | Prettier                              |
| `npm test`                        | All Vitest tests                      |
| `npm run test:unit`               | Unit tests                            |
| `npm run test:integration`        | Integration tests                     |
| `npm run test:watch`              | Vitest watch mode                     |
| `npm run test:coverage`           | Coverage report                       |
| `npm run db:up` / `db:down`       | Start/stop MongoDB via Docker Compose |

## Base API

- `GET /health` → `200` with `{ status, service, timestamp, uptime }`.
- Unknown routes → `404` `{ error: { code: 'ROUTE_NOT_FOUND', message } }`.
- Unhandled errors → `500` `{ error: { code: 'INTERNAL_SERVER_ERROR', message } }`.

## Deployment (Vercel)

The API deploys as a single Vercel Function. Vercel detects Express from
`src/server.ts` (entrypoint names `server`, `app`, or `index` at the repo root
or in `src/`, with a direct `express` import) and invokes the default-exported
app. `vercel.json` pins the Express preset.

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
5. Wire adapters and use cases in `src/main/container.ts` (create it) and mount
   routes in `src/main/app.ts`.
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
