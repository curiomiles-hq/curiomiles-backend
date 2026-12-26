# Documentation

Living documentation for the Curiomiles backend base scaffold. Feature work
adds to these documents in the same change.

| Document                                   | Purpose                                                      |
| ------------------------------------------ | ------------------------------------------------------------ |
| [architecture.md](architecture.md)         | Layers, dependency rule, module map, entry points, decisions |
| [business-rules.md](business-rules.md)     | Numbered business rules (`BR-###`), invariants, error codes  |
| [code-logic.md](code-logic.md)             | How each base module works: inputs, outputs, flow, errors    |
| [api.md](api.md)                           | Endpoint contracts, response/error shapes                    |
| [decisions/README.md](decisions/README.md) | Architecture Decision Records and template                   |

## Standards

- Every failure uses a stable `UPPER_SNAKE_CASE` error code.
- Business rules belong in domain/application layers, not only in schemas.
- Business rules are numbered `BR-001`, `BR-002`, … and list enforcement and
  tests; removed rules are marked superseded, never renumbered.
- Code logic references symbols and module paths, not line numbers.
- Accepted ADRs are immutable; supersede with a new ADR instead of editing.
- Use relative links and ISO dates. Never commit secrets or real credentials.

## Workflow

1. Read the affected documents before changing code.
2. Change code and tests together; name tests so the covered behavior is
   discoverable.
3. Update business rules, architecture, code logic, API docs, README, and ADRs
   as needed in the same change.
4. Run `npm run format:check && npm run lint && npm run typecheck && npm test`.
