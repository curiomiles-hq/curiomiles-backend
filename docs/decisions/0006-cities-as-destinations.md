# ADR-0006: Cities as destinations; retire the destinations collection

- **Status:** Accepted
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [ADR-0002](0002-read-only-reference-data.md), [API reference](../api.md), [Architecture](../architecture.md), [Business rules](../business-rules.md)

## Context

The first destination implementation introduced an app-owned `destinations`
collection. In practice, the product already has an authoritative geographic
dataset with 172,220 cities, and the destination screens were empty whenever that
new collection had no rows. Product direction is that a destination **is** a
city from that existing dataset, and that user additions should live alongside
the reference cities rather than in a separate destination entity.

The reference dataset is still imported from third-party sources and must remain
immutable. The pre-existing unrelated Atlas `users` collection must also remain
untouched.

## Decision

1. Retire the `destinations` collection, destination entity, API, seed script, and
   related indexes.
2. Treat a city record as the destination record. The internal destination
   catalogue lists reference cities and custom cities together; every result
   exposes `source: "reference" | "custom"`.
3. Keep reference collections (`regions`, `countries`, `currencies`, `cities`)
   read-only and continue writing user additions to `custom_regions`,
   `custom_currencies`, and `custom_cities`.
4. Allow `POST`, `PATCH`, and `DELETE` for custom cities only. Reference city
   writes return `403 REFERENCE_CITY_READ_ONLY`.
5. Custom cities derive region and subregion from an existing country; changing
   the country re-resolves them. A custom city must include name, country, and
   valid WGS84 coordinates.
6. The internal destination screen provides:
   - a paginated, searchable catalogue over cities;
   - continent counts and a Leaflet map preview;
   - a detail view with kind, country/region/subregion hierarchy, currencies,
     administrative areas, coordinates, source, and map location.
7. Destination-specific fields that cities do not have (for example status, tags,
   images, descriptions) are no longer part of the destination contract.

## Consequences

**Positive**

- The destination screens immediately display the imported dataset instead of
  requiring a second, parallel destination dataset.
- Reference data remains safe from re-imports and user edits.
- User additions are still clearly marked and persist across imports.
- One search, pagination, and map pipeline serves both reference and custom data.

**Negative / costs**

- Destinations cannot have their own status, tags, images, or description without
  extending the city model or introducing a new app-owned metadata collection.
- Searching 172,220 cities requires prefix-based search and pagination; the map
  shows a bounded sample when no region/country/search filter is applied.
- City names are not unique; the UI shows country/region/admin fields to
  disambiguate, and the country filter is the reliable way to select the intended
  city.
- Custom city write endpoints are currently on the public reference API surface
  and need explicit exposure/protection before public launch.

**Follow-ups**

- Add authentication/authorization to custom reference write endpoints before the
  website is public.
- If destination-specific curation returns (status, tags, media), add a separate
  app-owned metadata collection keyed by city id rather than resurrecting a
  duplicated destination entity.

## Alternatives considered

- **Write user destinations directly into reference collections:** rejected
  because it breaks the read-only import contract and risks data loss on rebuild.
- **Keep the `destinations` collection and show reference cities separately:**
  rejected because product direction is that the existing city dataset is the
  destination source, and the empty parallel collection caused the original bug.
- **Show only a curated subset of reference cities:** deferred because the
  dataset has no popularity/curation flag; the catalogue and map filters provide
  discovery without inventing one.
