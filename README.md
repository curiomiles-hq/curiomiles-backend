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
└── main/
    ├── container.ts   # dependency wiring
    ├── app.ts         # Express app factory (used by tests too)
    └── server.ts      # bootstrap + graceful shutdown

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

Base path: `/api/v1`

| Method | Path         | Description                    |
| ------ | ------------ | ------------------------------ |
| GET    | `/health`    | Liveness probe                 |
| POST   | `/users`     | Register a user                |
| GET    | `/users`     | List users (`?limit=&offset=`) |
| GET    | `/users/:id` | Fetch a user by id             |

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

## Scripts

| Script                      | Purpose                                |
| --------------------------- | -------------------------------------- |
| `npm run dev`               | Watch mode with tsx                    |
| `npm run build`             | Compile to `dist/`                     |
| `npm start`                 | Run the compiled server                |
| `npm run typecheck`         | `tsc --noEmit` over source + tests     |
| `npm run lint`              | ESLint (includes layer-boundary rules) |
| `npm run format`            | Prettier write                         |
| `npm test`                  | All tests                              |
| `npm run test:unit`         | Unit tests only (fast, no DB)          |
| `npm run test:integration`  | HTTP tests with in-memory MongoDB      |
| `npm run test:coverage`     | Coverage report (V8)                   |
| `npm run db:up` / `db:down` | Start/stop local MongoDB via Docker    |

The first integration run downloads a MongoDB binary for
`mongodb-memory-server`; it is cached for subsequent runs.

## Environment variables

See `.env.example`.

| Variable          | Required | Default       | Notes                                    |
| ----------------- | -------- | ------------- | ---------------------------------------- |
| `NODE_ENV`        | no       | `development` | `development` enables pretty logs        |
| `PORT`            | no       | `4000`        |                                          |
| `MONGODB_URL`     | yes      | —             | Connection URL without the database name |
| `MONGODB_DB_NAME` | yes      | —             | Database name                            |
| `CORS_ORIGIN`     | no       | `*`           | Comma-separated origin list              |
| `LOG_LEVEL`       | no       | `info`        | pino level                               |

Environment variables are validated with Zod at startup (`src/infrastructure/config/env.ts`).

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

- [Business rules](docs/business-rules.md) — numbered rules, error codes, enforcement, tests
- [Architecture](docs/architecture.md) — layers, dependency rule, flows, decisions
- [Code logic](docs/code-logic.md) — module-by-module behavior
- [Decisions (ADRs)](docs/decisions/README.md) — significant technical decisions

The project skill
[`.claude/skills/curiomiles-docs/SKILL.md`](.claude/skills/curiomiles-docs/SKILL.md)
and [`CLAUDE.md`](CLAUDE.md) require these documents to be updated with every
coding change.

## Notes

- Authentication/authorization is not wired yet; the user module is the
  reference slice for adding it.
- Passwords are stored as `scrypt` hashes (`scrypt$salt$key`) via
  `PasswordHasher`, never in plaintext, and never returned by the API.
- Graceful shutdown closes the HTTP server and MongoDB connection on
  `SIGINT`/`SIGTERM`.
