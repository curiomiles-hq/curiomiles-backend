# ADR-0002: Read-only reference data with app-owned custom collections

- **Status:** Superseded by ADR-0006
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [API reference](../api.md), [Architecture](../architecture.md), [Business rules](../business-rules.md)

## Context

The geographic reference dataset (`regions` 31, `countries` 252, `currencies`
181, `cities` 172,220) is imported from third-party sources and is treated as
authoritative. Its contract says the reference collections are read-only, and the
Atlas database also contains an unrelated `users` collection that must not be
touched. The product nevertheless needs users to add a currency, region, or city
that is missing from the reference data, and needs an editable destination entity
that products can later reference.

Mutating the reference collections would break the import/rebuild guarantees,
mix user data into vendored data, and risk losing additions on re-import. Adding
custom records directly to `users` or the reference collections is therefore
not acceptable.

## Decision

1. Never write to `regions`, `countries`, `currencies`, or `cities`.
2. Store user additions in app-owned collections:
   - `custom_regions`
   - `custom_currencies`
   - `custom_cities`
3. Merge reference and custom records in repository reads and tag each result
   with `source: "reference" | "custom"`.
4. Give custom records namespaced ids:
   - `REG-custom-<slug>` / `SUB-custom-<slug>`
   - `city_custom_<uuid>`
   - custom currency codes remain ISO-like three-letter codes, unique across
     both sources.
5. Store destinations in an app-owned `destinations` collection with its own
   slug, tags, status, GeoJSON point, and reference ids.
6. Store app user accounts in `app_users`, never the pre-existing `users`
   collection.
7. Never allow custom regions to be attached to reference countries; custom
   regions are tagging/display records (`countryCount = 0`). Custom cities derive
   region/subregion from their existing country.

## Consequences

**Positive**

- Reference data remains immutable and can be re-imported safely.
- User additions persist independently and are clearly marked.
- The unrelated `users` collection is untouched.
- Destinations can evolve without changing the vendored dataset.

**Negative / costs**

- Reads must merge two collections (in-memory for small sets, `$unionWith` for
  cities).
- `GET /regions/:id/countries` returns an empty page for custom regions.
- Custom records need duplicate checks across both sources (notably currencies).
- Operational scripts must sync custom-collection indexes separately from the
  read-only reference indexes.

**Follow-ups**

- If custom reference data grows large, replace in-memory merging for regions
  and currencies with `$unionWith` pipelines.
- Add update/delete endpoints for custom records only if needed, with the same
  reference-integrity checks.

## Alternatives considered

- **Write custom rows into the reference collections with a `custom` flag:**
  simplest to query, but violates the read-only contract, complicates re-import,
  and risks mixing or overwriting vendor data.
- **Fork/replace the reference dataset with a fully editable copy:** loses the
  upstream rebuild path and requires syncing 172k+ documents on every update.
- **Store custom records only in the destination document:** duplicates data,
  prevents reuse across destinations, and makes search inconsistent.
