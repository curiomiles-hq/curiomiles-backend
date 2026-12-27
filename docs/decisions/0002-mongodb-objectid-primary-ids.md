# ADR-0002: MongoDB ObjectId as the sole primary identifier

- **Status:** Accepted
- **Date:** 2026-12-27
- **Deciders:** Curiomiles engineering
- **Related:** [Architecture](../architecture.md), [Business rules](../business-rules.md), see [BR-016](../business-rules.md)

## Context

The backend previously generated application-level string ids (UUIDs for option
masters, departments, designations, rules, and users, and readable slugs such as
`user-isha-verma` or `transport-himalayan-tempo-traveller` for sample records) and
stored them in a separate `id` column alongside MongoDB's `_id`. That duplicated
identity, required an `IdGenerator` port/adapter in the domain/application flow,
and made references and API payloads depend on custom string conventions.

MongoDB already assigns every document a unique, indexed 12-byte ObjectId `_id`
by default.

## Decision

Use MongoDB's default `_id` ObjectId as the sole primary identifier for every
collection:

- Mongoose models have no custom `id` field.
- Domain entities create with `id: ''`; repositories insert without `_id` and
  return the document with `id = _id.toString()`.
- API responses expose that ObjectId string as `id` (24-character hex); path
  parameters and reference fields (`typeId`, `categoryId`, `departmentId`,
  etc.) accept the same `_id` string.
- `parseObjectId` validates incoming id strings; malformed ids behave as missing
  records (`*_NOT_FOUND`).
- The `IdGenerator` port and `CryptoIdGenerator` adapter are removed.
- Existing databases are converted with `npm run migrate:mongodb-ids`, which
  rewrites legacy references to ObjectId strings and drops legacy `id_1`
  indexes.

## Consequences

**Positive**

- One identity source per document; no generator dependency in use cases.
- References match MongoDB indexed `_id`, and API shape stays `id` so clients do
  not change.
- Legacy data can be migrated in place.

**Negative / costs**

- Existing JWT sessions whose subject was a custom user id become invalid after
  migration and require re-login.
- Legacy `id_1` indexes must be dropped during migration; re-running seeds
  relies on natural-key lookups instead of deterministic ids.
- ObjectIds are not human-readable in logs/tests; tests use 24-hex assertions
  and repository references.

## Alternatives considered

- **Keep custom ids alongside `_id`:** preserves readable ids but duplicates
  identity and retains generator/index complexity.
- **Use readable slugs as `_id`:** readable URLs/logs, but requires generating
  and handling collisions/uniqueness and breaks default ObjectId casting.
- **Reference fields as native ObjectId instead of hex strings:** stronger
  schema typing, but adds Mongoose populate/casting complexity across DTOs and
  filters; hex strings remain simple and queryable.
