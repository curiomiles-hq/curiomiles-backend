# ADR-0003: Nearby cities via bounding box + Haversine

- **Status:** Accepted
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [API reference](../api.md), [Architecture](../architecture.md), [ADR-0002](0002-read-only-reference-data.md)

## Context

`GET /cities/near` must return cities within a radius, ordered by distance, over
172,220 reference cities plus an unknown number of custom cities. The reference
`cities` collection is read-only and has indexes on country/region/subregion/name/
admin1, but no GeoJSON field, no 2dsphere index, and no latitude/longitude index.
The dataset contract allows either a Haversine calculation in aggregation or a new
2dsphere field + index. Adding a GeoJSON field to every reference document would
mutate read-only data and require rewriting 172k documents.

## Decision

Use a latitude/longitude bounding-box filter followed by a Haversine distance
calculation in a MongoDB aggregation:

1. Convert `radiusKm` to latitude/longitude deltas, handling antimeridian wrap.
2. `$match` the bounding box to discard most cities.
3. `$unionWith` custom cities with the same box.
4. Compute `distanceKm` with the Haversine formula using `$atan2`.
5. Filter by the exact radius, sort by distance, and limit.

No field or index is added to the reference collections.

## Consequences

**Positive**

- Reference data stays untouched and re-importable.
- Custom cities participate in the same query.
- Distance filtering is exact at the radius edge.
- Observed locally: 100 km query over 172k cities completed in ~78 ms.

**Negative / costs**

- The bounding-box prefilter still scans based on latitude because no lat/lng
  index exists; cost grows with the dataset.
- No 2dsphere index means no native geospatial optimization.
- Haversine treats Earth as a sphere (adequate for city discovery; not survey
  grade).

**Follow-ups**

- If latency degrades, build an app-owned `city_locations` collection with a
  GeoJSON point per city and a 2dsphere index, then use `$geoNear`.
- Consider a compound `{ lat: 1, lng: 1 }` index on a future writable city
  collection; do not modify the read-only reference indexes without an operator
  decision.

## Alternatives considered

- **Add a GeoJSON `location` field and 2dsphere index to `cities`:** fastest
  queries, but mutates the read-only dataset and requires migrating 172k docs on
  every import.
- **Load candidates into the application and compute distance in Node:** more
  data transfer and memory pressure; MongoDB aggregation is closer to the data.
- **Approximate with a grid/prefix scheme:** more operational complexity for a
  feature whose current latency is acceptable.
