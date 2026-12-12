---
name: curiomiles-docs
description: Maintain living documentation for the Curiomiles backend on every coding task. Use whenever adding, changing, fixing, refactoring, or reviewing code in this repository. Records business rules in docs/business-rules.md, architecture and dependency decisions in docs/architecture.md, implementation walkthroughs in docs/code-logic.md, and keeps the docs index, ADRs, README, and API/operations notes current.
---

# Curiomiles Documentation Keeper

## Objective

Keep documentation in lockstep with the code. In this repository, documentation
is a deliverable: a change that alters behavior, architecture, or operations is
not complete until the affected documents are updated.

Code is the source of truth for what happens; the docs explain **why**, **what
rule**, and **how it is enforced**. When they disagree, fix the docs (and add the
missing test) in the same change.

## When to use

Use this skill for any work in this repository that touches:

- domain entities, value objects, invariants, or errors
- use cases, ports, DTOs, or application workflows
- repositories, database models, migrations, or external adapters
- HTTP routes, controllers, schemas, middleware, or API contracts
- configuration, logging, startup/shutdown, or dependencies
- tests that define or change expected behavior
- documentation or architecture requests

Formatting-only changes and dependency bumps with no behavioral or structural
impact may skip updates—but say so explicitly in the final summary.

## Canonical documents

| Document                 | Contains                                                                                                | Update when                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `docs/business-rules.md` | Numbered business rules, invariants, validation, error codes, enforcement locations, covering tests     | Any rule is added, changed, removed, or newly enforced            |
| `docs/architecture.md`   | Layers, dependency rule, module map, request/data flow, ports and adapters, decisions, quality strategy | Files/modules, dependencies, flows, adapters, or decisions change |
| `docs/code-logic.md`     | Module-by-module behavior: purpose, inputs/outputs, flow, errors, dependencies, tests                   | Implementation logic changes, even if the business rule does not  |
| `docs/README.md`         | Documentation index, standards, templates, recommended future docs                                      | Documents are added/moved/retired, or standards change            |
| `docs/decisions/`        | Architecture Decision Records (ADRs)                                                                    | A significant, hard-to-reverse technical decision is made         |
| `README.md`              | Public overview, setup, scripts, API surface                                                            | Commands, endpoints, stack, or setup change                       |
| `.env.example`           | Supported environment variables (never real values)                                                     | Configuration changes                                             |

## Mandatory workflow

### 1. Before changing code

1. Read `docs/README.md`, then the relevant sections of
   `docs/business-rules.md`, `docs/architecture.md`, and `docs/code-logic.md`.
2. Inspect the code and tests that currently enforce the behavior.
3. List the affected rule IDs (BR-###) and decide whether new IDs are needed.
4. Identify architectural impact: layer crossings, new ports/adapters,
   dependency changes, or a decision that warrants an ADR.
5. If a new significant decision is needed, draft
   `docs/decisions/NNNN-short-title.md` before or alongside implementation.

### 2. While changing code

- Enforce business rules in the domain or application layer—not only in
  controllers or database schemas.
- Give every failure a stable `UPPER_SNAKE_CASE` error code.
- Add or update tests that exercise the rule; name tests so the covered rule is
  discoverable (for example, mention the behavior or BR ID).
- Respect the dependency rule: domain depends on nothing; application depends
  on domain; infrastructure/presentation depend inward; only `src/main/` wires
  everything.
- Never put secrets, real `.env` values, or credentials in documentation.

### 3. After changing code

1. **Business rules** — add new BR IDs, amend changed rules, and mark removed
   rules `Superseded by BR-###` (never renumber or silently delete).
2. **Architecture** — update the module map, diagrams, dependency notes, error
   mapping, and ADR links when structure changes.
3. **Code logic** — update the affected module's purpose, flow, inputs/outputs,
   edge cases, errors, dependencies, and test references.
4. **Docs index / README / env example** — update when commands, endpoints,
   configuration, or the document set changes.
5. **ADRs** — create a new numbered record for significant decisions; never edit
   an accepted ADR's decision—supersede it with a new ADR.
6. Run the quality gates: `npm run format:check`, `npm run lint`,
   `npm run typecheck`, `npm test`.
7. In your final response, list the documents you updated. If none were needed,
   state why.

## Documentation standards

- **Business rules** use stable IDs `BR-001`, `BR-002`, … and this table shape:

  | ID     | Rule                                    | Enforced in                                       | Tests                    | Status |
  | ------ | --------------------------------------- | ------------------------------------------------- | ------------------------ | ------ |
  | BR-001 | Rule statement in one or two sentences. | `src/.../file.ts` (`Symbol`), `src/.../schema.ts` | `tests/.../file.test.ts` | Active |

- **Architecture** uses Mermaid diagrams for layers and flows, names the
  allowed dependency direction, and links to real files. Do not duplicate the
  entire README—link instead.
- **Code logic** documents symbols and module paths, not line numbers (they
  drift). Include: purpose, inputs, outputs, main flow, edge cases, errors, and
  the tests that protect it.
- **ADRs** live at `docs/decisions/NNNN-short-title.md` with:
  `Status`, `Date`, `Context`, `Decision`, `Consequences`, `Alternatives`.
- Use relative links, ISO dates (`YYYY-MM-DD`), and the existing terminology.
- Keep entries concise and specific. Prefer a table or bullet list over prose.
- Do not document third-party internals; document how this repository uses them.
- Do not invent behavior. If the code does not enforce a stated rule, add the
  enforcement or mark it as not implemented and flag it.

## Recommended documentation map

`docs/README.md` tracks the full documentation roadmap. Add documents when they
earn their keep:

- `docs/api.md` — endpoint contracts, examples, error codes (when the API grows)
- `docs/operations.md` — environments, deploy, runbook, monitoring, incidents
- `docs/security.md` — authentication, authorization, roles, secrets, threats
- `docs/testing.md` — test strategy beyond the README summary
- `docs/glossary.md` — domain vocabulary
- `CHANGELOG.md` — user-visible changes per release

Do not create empty placeholders just to fill the roadmap; create a document when
there is real content to maintain.

## Definition of done

- [ ] Affected BR IDs added, updated, or marked superseded, with tests
- [ ] Architecture docs reflect any structural or dependency change
- [ ] Code logic walkthrough updated for changed modules
- [ ] ADR created for significant decisions
- [ ] README/docs index/env example updated when applicable
- [ ] `format:check`, `lint`, `typecheck`, and tests pass
- [ ] Final summary lists docs updated or explains why none were needed
