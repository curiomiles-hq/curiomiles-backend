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

Constructs `MongooseUserRepository`, `ScryptPasswordHasher`,
`CryptoIdGenerator`; injects them into use cases; injects use cases into
`UserController`. This is the only place adapters are instantiated.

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

## Test map

| Concern                        | Test file                                               |
| ------------------------------ | ------------------------------------------------------- |
| Email invariants               | `tests/unit/domain/email.value-object.test.ts`          |
| Registration/application rules | `tests/unit/application/register-user.use-case.test.ts` |
| Get/list use cases             | `tests/unit/application/user-queries.use-case.test.ts`  |
| HTTP contract + persistence    | `tests/integration/users.routes.test.ts`                |
| Test doubles                   | `tests/support/`                                        |

When changing a module, update its section here and the corresponding rule/test
references in [business-rules.md](business-rules.md).
