# Curiomiles Backend Documentation

Living documentation for the backend. The code is the source of truth for
behavior; these documents explain intent, rules, and enforcement, and must change
with the code.

Maintenance is driven by the project skill
[`.claude/skills/curiomiles-docs/SKILL.md`](../.claude/skills/curiomiles-docs/SKILL.md)
and summarized in [`CLAUDE.md`](../CLAUDE.md).

## Start here

| If you are…                 | Read in this order                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| New to the repository       | Root [`README.md`](../README.md) → [Architecture](architecture.md) → [Code logic](code-logic.md) |
| Changing behavior           | [Business rules](business-rules.md) → relevant [code logic](code-logic.md) section → tests       |
| Changing structure or stack | [Architecture](architecture.md) → [Decisions](decisions/README.md)                               |
| Calling the API             | [API reference](api.md)                                                                          |
| Managing internal access    | [Security](security.md) → [API internal endpoints](api.md#internal-tools-access)                 |
| Debugging a request         | [Code logic](code-logic.md) request flow → [Architecture](architecture.md) error mapping         |

## Canonical documents

| Document                                 | Contents                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------- |
| [`business-rules.md`](business-rules.md) | Numbered rules (BR-###), invariants, validation, error codes, enforcement, tests |
| [`api.md`](api.md)                       | Endpoint contracts, examples, pagination, data ownership, attribution            |
| [`architecture.md`](architecture.md)     | Layers, dependency rule, module map, flows, ports/adapters, quality strategy     |
| [`code-logic.md`](code-logic.md)         | Module-by-module implementation behavior, inputs/outputs, errors, tests          |
| [`security.md`](security.md)             | Authentication, JWT, RBAC, bootstrap, hardening gaps                             |
| [`decisions/`](decisions/README.md)      | Architecture Decision Records (ADRs)                                             |
| Root [`README.md`](../README.md)         | Public overview, setup, scripts, API surface                                     |

## Recommended documentation roadmap

Add each document when it has real content to maintain—not as an empty
placeholder.

| Area               | Suggested document  | Status   | Create when…                                     |
| ------------------ | ------------------- | -------- | ------------------------------------------------ |
| Business rules     | `business-rules.md` | Existing | —                                                |
| Architecture       | `architecture.md`   | Existing | —                                                |
| Code logic         | `code-logic.md`     | Existing | —                                                |
| Decisions          | `decisions/`        | Existing | —                                                |
| API reference      | `api.md`            | Existing | —                                                |
| Operations runbook | `operations.md`     | Planned  | Deployment, environments, or on-call work begins |
| Security           | `security.md`       | Existing | —                                                |
| Testing strategy   | `testing.md`        | Planned  | Test layers or fixtures need explanation         |
| Domain glossary    | `glossary.md`       | Planned  | Domain vocabulary becomes ambiguous              |
| Release changelog  | `../CHANGELOG.md`   | Planned  | First release is tagged                          |

## Maintenance rules

1. Every behavior or structure change updates the affected document in the same
   change. Documentation is part of the definition of done.
2. Business rule IDs are permanent. Amend the rule in place; mark removed rules
   `Superseded by BR-###`. Never renumber.
3. ADRs are immutable once accepted. Supersede with a new ADR.
4. Link to code and tests with relative paths and symbols; do not use line
   numbers.
5. Keep documents concise and non-duplicative. Link instead of copying.
6. Never include secrets, credentials, or real environment values.
7. If the code and a document disagree, the code wins: fix the document and add
   the missing test or enforcement.

## Standards and templates

### Business rule row

```markdown
| ID     | Rule                                 | Enforced in                                      | Tests                    | Status |
| ------ | ------------------------------------ | ------------------------------------------------ | ------------------------ | ------ |
| BR-001 | One or two sentences, testable rule. | `src/.../file.ts` (`Symbol`); adapter constraint | `tests/.../file.test.ts` | Active |
```

### ADR

See [`decisions/README.md`](decisions/README.md) for the template and index.

### Code logic section

```markdown
### <Module or symbol>

- **Purpose:**
- **Inputs:**
- **Outputs:**
- **Flow:**
- **Edge cases and errors:**
- **Dependencies:**
- **Tests:**
```

Use Mermaid for architecture and sequence diagrams. Use ISO dates
(`YYYY-MM-DD`) for status changes.
