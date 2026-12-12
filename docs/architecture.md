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
│   ├── entities/user.entity.ts            # User aggregate + invariants
│   ├── value-objects/email.value-object.ts# Email normalization/validation
│   ├── repositories/user.repository.ts    # Persistence port
│   └── errors/domain.error.ts             # Domain error base
├── application/
│   ├── use-cases/users/                   # register, get by id, list
│   ├── ports/                             # PasswordHasher, IdGenerator
│   ├── dtos/user.dto.ts                   # Public user shape
│   ├── mappers/user.mapper.ts             # Entity → DTO
│   └── errors/application.error.ts        # Validation/Conflict/NotFound
├── infrastructure/
│   ├── database/mongoose/                 # connection, model, mapper, repository
│   ├── crypto/scrypt-password-hasher.ts    # PasswordHasher adapter
│   ├── id/crypto-id-generator.ts           # UUID adapter
│   ├── config/env.ts                       # Zod-validated environment
│   └── logging/logger.ts                   # pino factory
├── presentation/http/
│   ├── controllers/user.controller.ts
│   ├── routes/{api,user}.routes.ts
│   ├── schemas/user.schemas.ts
│   └── middlewares/{error-handler,not-found}.middleware.ts
└── main/
    ├── container.ts                       # Ports → adapters → use cases
    ├── app.ts                             # Express app factory (testable)
    └── server.ts                          # Bootstrap + graceful shutdown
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

| Source                            | HTTP | Code                        |
| --------------------------------- | ---- | --------------------------- |
| `ZodError` (body/query/params)    | 400  | `VALIDATION_ERROR`          |
| `DomainError` / `ValidationError` | 400  | Domain-specific code        |
| `NotFoundError`                   | 404  | `USER_NOT_FOUND`            |
| `ConflictError`                   | 409  | `USER_EMAIL_ALREADY_EXISTS` |
| Unknown error                     | 500  | `INTERNAL_SERVER_ERROR`     |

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

## Composition root

`src/main/container.ts` constructs adapters and injects them into use cases,
then injects use cases into controllers. No other layer instantiates adapters.
Adding a module means extending this container and the API router.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, and `LOG_LEVEL` with Zod at
  startup.
- `.env` is optional; process environment is supported.
- `src/infrastructure/logging/logger.ts` creates a pino logger; development uses
  `pino-pretty`, other environments emit JSON.
- `pino-http` logs requests. `helmet` sets security headers; CORS origins are
  configured by `CORS_ORIGIN`.
- `GET /health` reports liveness; it does not check MongoDB.

## Quality strategy

| Layer          | Test style                                                             |
| -------------- | ---------------------------------------------------------------------- |
| domain         | Pure unit tests for value objects/invariants                           |
| application    | Unit tests with in-memory `UserRepository` and deterministic fakes     |
| infrastructure | Covered through HTTP integration tests against `mongodb-memory-server` |
| presentation   | HTTP integration tests with Supertest (status, body, error codes)      |
| architecture   | ESLint import boundaries; `tsc` strict mode; Prettier formatting       |

## Decisions

See [`docs/decisions/`](decisions/README.md). Significant, hard-to-reverse
choices get an ADR; accepted ADRs are superseded, never edited.
