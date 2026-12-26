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
│   └── errors/domain.error.ts              # transport-agnostic business errors
├── application/
│   └── errors/application.error.ts         # use-case errors mapped to HTTP
├── infrastructure/
│   ├── config/env.ts                       # Zod-validated environment
│   ├── logging/logger.ts                   # pino factory
│   └── database/mongoose/connection.ts     # connect/disconnect helpers
├── presentation/http/
│   └── middlewares/
│       ├── error-handler.middleware.ts     # centralized error → HTTP mapping
│       └── not-found.middleware.ts         # JSON 404
├── main/
│   ├── app.ts                              # Express app factory (testable)
│   └── server.ts                           # Bootstrap + graceful shutdown
└── server.ts                               # Vercel serverless entrypoint
```

The base scaffold has no entities, use cases, repositories, controllers,
routes, or composition root yet. Feature modules create them in their layers.

## Runtime request flow (base)

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Express app (main/app.ts)
    participant H as Health handler
    C->>A: GET /health
    A->>A: helmet → CORS → JSON → pino-http
    A->>H: route match
    H-->>C: 200 { status, service, timestamp, uptime }
    C->>A: any unknown route
    A-->>C: 404 ROUTE_NOT_FOUND (if it reached the app)
```

Middleware order in `createApp`: helmet → CORS → JSON body parser (1 MB) →
pino-http → `/health` → 404 handler → error handler.

## Entry points

- `src/main/server.ts` — long-running process for local development and
  container hosting: loads `.env` when present, connects MongoDB, listens on
  `PORT`, and shuts down gracefully.
- `src/server.ts` — Vercel serverless entrypoint. Vercel detects Express from a
  `server`, `app`, or `index` file at the root or in `src/` **that imports
  `express` directly**, then invokes the default-exported app as a single
  function. It never calls `listen`.

## Composition root (to add with the first feature)

When features are added, create `src/main/container.ts` to instantiate
adapters, inject them into use cases and controllers, and expose the controller
instances to `createApp`. No other layer instantiates adapters.

## Configuration and observability

- `src/infrastructure/config/env.ts` validates `NODE_ENV`, `PORT`,
  `MONGODB_URL`, `MONGODB_DB_NAME`, `CORS_ORIGIN`, and `LOG_LEVEL`. Invalid
  configuration fails fast at startup.
- `src/infrastructure/logging/logger.ts` creates pino (pretty in development).
- `GET /health` reports service status without touching the database.
- Errors are logged by `createErrorHandler`; responses never leak stack traces.

## Testing

- Unit tests (`tests/unit/`) cover pure logic without I/O.
- Integration tests (`tests/integration/`) use Supertest against `createApp`.
- `tests/support/` is reserved for shared fakes/fixtures once features exist.

## Decisions

See [decisions/README.md](decisions/README.md). ADR-0001 records the Clean
Architecture layering decision.
