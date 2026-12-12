# Curiomiles Backend — Claude Instructions

## Documentation is part of every change

This repository keeps living documentation under [`docs/`](docs/README.md):

- [`docs/business-rules.md`](docs/business-rules.md) — canonical business rules and invariants
- [`docs/architecture.md`](docs/architecture.md) — layering, dependency rule, flows, decisions
- [`docs/code-logic.md`](docs/code-logic.md) — how each module works
- [`docs/README.md`](docs/README.md) — documentation index, standards, and roadmap

**Before coding:** invoke the `curiomiles-docs` skill
(`.claude/skills/curiomiles-docs/SKILL.md`) and read the relevant sections.

**After coding:** update the affected documents in the same change. If a change
truly does not affect them, say so explicitly in your final summary.

## Architecture guardrails

- Follow the Clean Architecture dependency rule; verify with `npm run lint`.
- Domain and application code must not import Express, Mongoose, pino, zod, or
  any `infrastructure/`, `presentation/`, or `main/` module.
- Wire ports to adapters only in `src/main/container.ts`.
- Business rules belong in the domain/application layers, never only in HTTP
  schemas or database models.
- Add or update tests for every behavior change; name stable error codes in
  `UPPER_SNAKE_CASE`.

## Quality gates

Run before finishing:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
```
