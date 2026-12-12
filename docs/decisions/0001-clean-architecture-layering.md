# ADR-0001: Clean Architecture layering

- **Status:** Accepted
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md)

## Context

The backend serves both the public website and internal tools and is expected to
grow module by module. Business rules (user registration, uniqueness, password
policy) must be testable without a database or HTTP server, and the persistence
mechanism should be replaceable without rewriting use cases.

The initial stack is Express 5, MongoDB via Mongoose, Zod, and pino. Frameworks
and storage are details that should not leak into business logic.

## Decision

Adopt Clean Architecture with four layers plus a composition root:

- `domain` — entities, value objects, repository interfaces, domain errors.
  Depends on nothing outside itself.
- `application` — use cases, application ports, DTOs, mapping. Depends only on
  `domain`.
- `infrastructure` — Mongoose, scrypt, UUID, environment, logging adapters.
  Depends inward on `domain` and `application`.
- `presentation` — Express controllers, routes, Zod schemas, HTTP error
  mapping. Depends inward on `application` and `domain`.
- `main` — composition root that wires ports to adapters and builds the app.

Dependencies are injected manually through constructors. No DI container is
used. The dependency rule is enforced by ESLint `import/no-restricted-paths`
zones in `eslint.config.js`.

## Consequences

**Positive**

- Business rules are unit-testable with in-memory adapters and deterministic
  fakes; no database required.
- HTTP and MongoDB can change independently of use cases.
- Wiring is explicit in `src/main/container.ts`.
- Boundary violations fail lint, not review.

**Negative / costs**

- More files and boilerplate per feature than a framework-centric layout.
- Developers must remember to wire new use cases in the container and router.
- Mapping between domain entities and persistence documents adds code.

**Follow-ups**

- Keep adapters thin; business logic belongs in domain/application.
- Add an ADR when introducing a new port, dependency-injection mechanism, or
  cross-cutting concern (auth, events, caching).

## Alternatives considered

- **Single-layer Express app (routes → models):** fastest to start, but couples
  business rules to Express and Mongoose, making them hard to test and reuse.
- **NestJS modules and DI:** provides structure and DI out of the box, but adds a
  framework-specific abstraction layer and opinionated conventions; the team
  chose explicit, framework-agnostic layering instead.
- **Repository pattern without layer boundaries:** isolates persistence but does
  not prevent HTTP or database details from leaking into use cases.
