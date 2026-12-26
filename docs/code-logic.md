# Code Logic

How each base module works. Feature modules should add their own sections here.

## Configuration

### `src/infrastructure/config/env.ts`

- Schema: `NODE_ENV`, `PORT`, `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`,
  `LOG_LEVEL`.
- `loadEnv(source?)` parses with Zod and throws
  `Invalid environment configuration: ...` on invalid values; callers let the
  process fail fast. `MONGODB_URL` must start with `mongodb://` or
  `mongodb+srv://`; database names allow letters, numbers, `_`, and `-`.
- Tests: `tests/unit/config/env.test.ts`.

## Logging

### `src/infrastructure/logging/logger.ts`

- `createLogger(env)` builds a pino logger with `service: 'curiomiles-backend'`.
- Development uses `pino-pretty`; other environments emit JSON.

## Persistence

### `src/infrastructure/database/mongoose/connection.ts`

- `connectToDatabase({ url, name })` sets `strictQuery` and connects with
  `dbName`.
- `disconnectFromDatabase()` closes the connection for graceful shutdown.

## HTTP application

### `src/main/app.ts`

- `createApp({ env, logger })` builds the Express app and applies middleware in
  order: helmet → CORS → JSON body parser (1 MB) → pino-http → `/health` → 404
  → error handler.
- `CORS_ORIGIN` accepts `*` or a comma-separated origin list.
- The Helmet default import is cast to a middleware factory because its hybrid
  CJS/ESM declarations can resolve differently across build toolchains.
- Exported separately from the server so tests can run without listening.

### `src/main/server.ts`

- Optionally loads `.env`, validates env, creates logger, connects MongoDB,
  builds the app, and listens on `PORT`.
- Graceful shutdown on `SIGINT`/`SIGTERM`: closes the HTTP server, disconnects
  MongoDB, exits 0; force-exits after 10 seconds.
- Startup failures log to stderr and exit 1.

### `src/server.ts`

- Vercel serverless entrypoint; must keep its name and its direct `express`
  import for Vercel detection.
- Creates an Express app and mounts the app from `createApp`; never calls
  `listen`. It does not connect to MongoDB until a feature needs it.

### `src/presentation/http/middlewares/error-handler.middleware.ts`

- Maps `ZodError` → 400 `VALIDATION_ERROR` with issue details.
- Maps `DomainError` / `ValidationError` → 400, `NotFoundError` → 404,
  `AuthenticationError` → 401, `ForbiddenError` → 403, `ConflictError` → 409,
  `ServiceUnavailableError` → 503, using the error's `code` and `message`.
- Logs unexpected errors and returns 500 `INTERNAL_SERVER_ERROR` without
  leaking internals. Delegates to Express if headers were already sent.

### `src/presentation/http/middlewares/not-found.middleware.ts`

- Returns 404 `{ error: { code: 'ROUTE_NOT_FOUND', message } }`.

## Errors

- `src/domain/errors/domain.error.ts` — `DomainError(message, code)` for broken
  business rules; transport-agnostic.
- `src/application/errors/application.error.ts` — `ApplicationError` subclasses
  (`NotFoundError`, `ConflictError`, `ValidationError`, `AuthenticationError`,
  `ForbiddenError`, `ServiceUnavailableError`) mapped by the error handler.

## Tests

- `tests/unit/config/env.test.ts` — env defaults and invalid URL rejection.
- `tests/integration/app.test.ts` — `/health` 200 and JSON 404 for unknown
  routes.
