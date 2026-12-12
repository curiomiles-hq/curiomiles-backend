# API Reference

Base URL: `/api/v1`

All request and response bodies are JSON. Errors use the envelope in
[Business rules](business-rules.md#error-codes) and on this page.

## Data ownership

| Collection                                             | Owner             | Writable through the API |
| ------------------------------------------------------ | ----------------- | ------------------------ |
| `regions`, `countries`, `currencies`, `cities`         | Reference dataset | **No** — read-only       |
| `custom_regions`, `custom_currencies`, `custom_cities` | This application  | Yes (`POST` endpoints)   |
| `destinations`                                         | This application  | Yes (CRUD)               |
| `app_users`                                            | This application  | Yes (existing auth API)  |

Reference documents are merged with app-owned custom documents in list/detail
responses. Every reference/custom record includes `"source": "reference"` or
`"source": "custom"`. The pre-existing unrelated `users` collection in the Atlas
database is never read or written; app accounts live in `app_users`.

## Pagination

List endpoints accept:

| Query   | Default | Rules         |
| ------- | ------- | ------------- |
| `page`  | `1`     | Integer ≥ 1   |
| `limit` | `20`    | Integer 1–100 |

Response shape:

```json
{
  "data": [],
  "meta": { "total": 172220, "page": 1, "limit": 20, "totalPages": 8611 }
}
```

`GET /cities/near` instead accepts `limit` only and returns a `count` meta field,
because results are ranked by distance.

## Regions

### `GET /regions`

Search continents, subregions, and app-created custom regions.

| Query   | Notes                                     |
| ------- | ----------------------------------------- |
| `type`  | `continent` or `subregion`                |
| `q`     | Case-insensitive contains match on `name` |
| `page`  | See [Pagination](#pagination)             |
| `limit` | See [Pagination](#pagination)             |

```bash
curl "http://localhost:4000/api/v1/regions?type=subregion&q=asia&limit=10"
```

### `GET /regions/:id`

Returns one region. Uses the region `_id` (`EU`, `SUB-southern-asia`, or a custom
id such as `SUB-custom-test-region`).

### `GET /regions/:id/countries`

Returns countries whose `region` equals a continent id, or whose `subregion`
equals a subregion id. Custom regions return an empty page because reference
countries cannot be reassigned.

### `POST /regions`

Creates an app-owned custom region in `custom_regions`.

```json
{
  "name": "Test Region",
  "type": "subregion",
  "parent": "EU",
  "lat": 48.5,
  "lng": 2.5
}
```

- Continents must omit `parent`; subregions require an existing continent.
- `lat`/`lng` are optional but must be provided together.
- The id is generated as `REG-custom-<slug>` or `SUB-custom-<slug>`.
- `countryCount` is `0`; custom regions are display/tagging records, not new
  country groupings.

## Countries

Countries are read-only reference data. There is no create/update endpoint.

### `GET /countries`

| Query       | Notes                                     |
| ----------- | ----------------------------------------- |
| `region`    | Continent id, e.g. `EU`                   |
| `subregion` | Subregion id, e.g. `SUB-southern-asia`    |
| `q`         | Case-insensitive contains match on `name` |
| `page`      | See [Pagination](#pagination)             |
| `limit`     | See [Pagination](#pagination)             |

```bash
curl "http://localhost:4000/api/v1/countries?region=EU&q=Fran"
```

### `GET /countries/:id`

`id` is the ISO 3166-1 alpha-2 code, e.g. `FR`.

### `GET /countries/:id/cities`

Paginated cities for a country.

## Cities

### `GET /cities`

| Query       | Notes                                          |
| ----------- | ---------------------------------------------- |
| `country`   | ISO alpha-2 country id                         |
| `region`    | Continent id                                   |
| `subregion` | Subregion id                                   |
| `admin1`    | Exact first-level administrative name          |
| `q`         | Case-insensitive **prefix** match on city name |
| `page`      | See [Pagination](#pagination)                  |
| `limit`     | See [Pagination](#pagination)                  |

City text search is prefix-based so the `name` index can be used; leading
wildcards are avoided at 172k+ documents. Accent-insensitive search is not
implemented yet (stored names include accents such as `Zürich`).

```bash
curl "http://localhost:4000/api/v1/cities?country=IN&q=Mum&limit=10"
```

### `GET /cities/near`

| Query      | Default | Rules               |
| ---------- | ------- | ------------------- |
| `lat`      | —       | Required, -90..90   |
| `lng`      | —       | Required, -180..180 |
| `radiusKm` | `50`    | > 0 and ≤ 1000      |
| `limit`    | `20`    | Integer 1–100       |

Returns cities within the radius, sorted by Haversine distance ascending. The
query uses a latitude/longitude bounding box before the distance calculation.
Custom cities are included.

```bash
curl "http://localhost:4000/api/v1/cities/near?lat=48.8566&lng=2.3522&radiusKm=100&limit=10"
```

```json
{
  "data": [{ "id": "city_paris", "name": "Paris", "distanceKm": 0.43, "source": "reference" }],
  "meta": { "lat": 48.8566, "lng": 2.3522, "radiusKm": 100, "limit": 10, "count": 1 }
}
```

### `GET /cities/:id`

Returns the city plus resolved `country` and `region` objects and the country's
`currencies`:

```json
{
  "data": {
    "id": "city_paris",
    "name": "Paris",
    "country": { "id": "FR", "name": "France" },
    "region": { "id": "EU", "name": "Europe" },
    "currencies": [{ "id": "EUR", "name": "Euro" }]
  }
}
```

### `POST /cities`

Creates an app-owned custom city in `custom_cities`. The region and subregion are
copied from the country.

```json
{
  "name": "Testville",
  "country": "FR",
  "lat": 48.9,
  "lng": 2.2,
  "admin1": "Île-de-France",
  "admin2": "Yvelines"
}
```

- `country` must exist.
- `lat`/`lng` are required and must be valid WGS84 coordinates.
- The id is generated as `city_custom_<uuid>`.
- Duplicate city names are allowed; identify cities by id (and country/admin1).

## Currencies

### `GET /currencies`

| Query   | Notes                                           |
| ------- | ----------------------------------------------- |
| `q`     | Case-insensitive contains match on code or name |
| `page`  | See [Pagination](#pagination)                   |
| `limit` | See [Pagination](#pagination)                   |

Merges reference currencies and app-owned `custom_currencies`.

### `GET /currencies/:id`

`id` is the ISO 4217 alphabetic code, e.g. `EUR`. Lookup is case-insensitive.

### `POST /currencies`

```json
{
  "code": "XTS",
  "name": "Test Currency",
  "native": "test currency",
  "symbol": "X",
  "symbolNative": "X",
  "numeric": "999",
  "decimals": 2
}
```

- `code` is three letters and is uppercased; it must not already exist in the
  reference or custom collections.
- `name` is required; other fields have sensible defaults.
- Records are written only to `custom_currencies`.

## Destinations

Destinations are the app-owned entities that products can reference later. They
are stored in `destinations`.

### `POST /destinations`

```json
{
  "name": "Paris City Break",
  "slug": "paris-city-break",
  "description": "A long weekend in Paris.",
  "countryId": "FR",
  "cityId": "city_paris",
  "tags": ["city", "europe"],
  "status": "published"
}
```

Validation:

- `countryId` must exist.
- `cityId` is optional; when present it must belong to `countryId`.
- `regionId` defaults to the country's continent; `subregionId` defaults to the
  country's subregion. Explicit overrides must exist and be consistent
  (`subregion.parent === regionId`).
- `lat`/`lng` default to the city, then the country; they must be provided
  together.
- `slug` is optional; it is generated from `name` when absent and must be unique.
- `tags` are lowercased and de-duplicated; `status` defaults to `draft`.
- A GeoJSON `location` point is derived in `[lng, lat]` order.

### `GET /destinations`

| Query       | Notes                                        |
| ----------- | -------------------------------------------- |
| `country`   | Country id                                   |
| `region`    | Continent id                                 |
| `subregion` | Subregion id                                 |
| `city`      | City id                                      |
| `tag`       | Single tag (case-insensitive)                |
| `status`    | `draft`, `published`, or `archived`          |
| `q`         | Case-insensitive contains match on name/slug |
| `page`      | See [Pagination](#pagination)                |
| `limit`     | See [Pagination](#pagination)                |

Results are newest first.

### `GET /destinations/:id`

Returns one destination or `404 DESTINATION_NOT_FOUND`.

### `PATCH /destinations/:id`

Partial update. Any subset of create fields may be sent; at least one field is
required. Changing `countryId` without a `cityId` that belongs to the new country
is rejected. When the country or city changes and coordinates are omitted, the
coordinates fall back to the new city/country.

```json
{ "name": "Paris Weekend", "status": "draft", "tags": ["weekend"] }
```

### `DELETE /destinations/:id`

Permanently deletes the destination and returns `204 No Content`.

## Error codes

| Code                              | HTTP | Meaning                                          |
| --------------------------------- | ---- | ------------------------------------------------ |
| `VALIDATION_ERROR`                | 400  | Zod payload/query/param validation failed        |
| `INVALID_COORDINATES`             | 400  | Lat/lng invalid or not provided together         |
| `INVALID_RADIUS`                  | 400  | Nearby radius outside 1–1000 km                  |
| `CITY_COUNTRY_MISMATCH`           | 400  | City does not belong to the given country        |
| `INVALID_REGION_TYPE`             | 400  | Region has the wrong continent/subregion type    |
| `REGION_PARENT_MISMATCH`          | 400  | Subregion does not belong to the chosen region   |
| `REGION_PARENT_REQUIRED`          | 400  | Custom subregion missing a parent                |
| `PARENT_NOT_ALLOWED`              | 400  | Custom continent supplied a parent               |
| `INVALID_REGION_PARENT`           | 400  | Custom subregion parent is not a continent       |
| `COUNTRY_NOT_FOUND`               | 404  | Country id does not exist                        |
| `CITY_NOT_FOUND`                  | 404  | City id does not exist                           |
| `REGION_NOT_FOUND`                | 404  | Region/subregion id does not exist               |
| `CURRENCY_NOT_FOUND`              | 404  | Currency code does not exist                     |
| `DESTINATION_NOT_FOUND`           | 404  | Destination id does not exist                    |
| `DESTINATION_SLUG_ALREADY_EXISTS` | 409  | Destination slug is already in use               |
| `CURRENCY_ALREADY_EXISTS`         | 409  | Currency code exists in reference or custom data |
| `REGION_ALREADY_EXISTS`           | 409  | Generated custom region id already exists        |
| `CITY_ALREADY_EXISTS`             | 409  | Generated custom city id already exists          |

Domain validation also exposes `INVALID_SLUG`, `INVALID_DESTINATION_NAME`,
`INVALID_DESTINATION_DESCRIPTION`, `INVALID_DESTINATION_IMAGES`,
`INVALID_DESTINATION_TAGS`, `INVALID_DESTINATION_STATUS`,
`INVALID_DESTINATION_REFS`, `INVALID_TIMESTAMPS`,
`INVALID_CURRENCY_CODE`, `INVALID_CURRENCY_NAME`,
`INVALID_CURRENCY_NUMERIC`, `INVALID_CURRENCY_DECIMALS`, and
`INVALID_CITY_NAME`. See [Business rules](business-rules.md) for every rule and
its enforcement.

## Data attribution

The reference dataset is imported from third-party sources. Attribution is
required:

| Data                            | Source                                  | License   |
| ------------------------------- | --------------------------------------- | --------- |
| Cities, admin divisions         | GeoNames via `cities.json`              | CC BY 4.0 |
| Countries, currencies           | annexare/Countries via `countries-list` | MIT       |
| Subregions, country coordinates | mledoze/countries via `world-countries` | ODbL 1.0  |

- GeoNames: https://www.geonames.org/ — CC BY 4.0
  (https://creativecommons.org/licenses/by/4.0/). Credit GeoNames wherever this
  data or derived output is displayed.
- Countries: https://github.com/annexare/Countries — MIT.
- world-countries: https://github.com/mledoze/countries — ODbL 1.0
  (https://opendatacommons.org/licenses/odbl/1-0/). The ODbL is share-alike for
  derived databases; review the terms before redistributing the dataset or a
  database built from it.

Include this attribution in the product's about/credits page and in any public
API documentation or data export.
