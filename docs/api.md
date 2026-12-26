# API Reference

Base path: `/api/v1`. All requests and responses are JSON.

Collections:

- `supply_stays` — stay records; taxonomy fields store option IDs.
- `supply_options` — master options for stay types, hotel categories, room
  options, and amenities (custom amenities are stored here too).
- `supply_transports` — transport records (name, kind, driven by, capacity,
  description, photo URL).
- `supply_activities` — activity records (name, destination, category, start/end
  location, duration in minutes, description, photo URLs).

## Health

### `GET /health`

Checks that the HTTP process is running. Does not require the database.

**Response `200`**

```json
{
  "status": "ok",
  "service": "curiomiles-backend",
  "timestamp": "2026-12-27T00:00:00.000Z",
  "uptime": 12.34
}
```

## Stays (`Supply`)

### Stay body

Used by `POST /supply/stays` and `PATCH /supply/stays/:id` (PATCH replaces the
full payload). Taxonomy IDs come from `GET /supply/stays/options`.

| Field                  | Type                          | Rules                                                                                                                                                                                                             |
| ---------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                 | string                        | 2–120 chars                                                                                                                                                                                                       |
| `destination`          | string                        | 1–80 chars (dropdown later via destination management)                                                                                                                                                            |
| `location`             | string                        | optional, max 120 chars (dropdown later)                                                                                                                                                                          |
| `typeId`               | string                        | existing option id in category `stay_type`                                                                                                                                                                        |
| `hotelCategoryId`      | string                        | existing option id in category `hotel_category`                                                                                                                                                                   |
| `starRating`           | integer                       | 1–5                                                                                                                                                                                                               |
| `roomOptionIds`        | string[]                      | at least 1; existing option ids in category `room_option`                                                                                                                                                         |
| `mapPinUrl`            | string                        | empty or http(s) URL                                                                                                                                                                                              |
| `amenityIds`           | string[]                      | existing option ids in category `amenity`                                                                                                                                                                         |
| `photos`               | array of `{ url, tag, alt? }` | `url` http(s), `tag` one of `Room`, `Reception`, `Exterior`, `Lobby`, `Dining`, `Pool`, `Spa`, `Bathroom`, `View`, `Other`; max 20. Form UI will pick these from the media gallery once the media service exists. |
| `status`               | `Active` \| `Inactive`        | default `Active`                                                                                                                                                                                                  |
| `vendorPocName`        | string                        | 2–120 chars                                                                                                                                                                                                       |
| `vendorPocCountryCode` | string                        | calling code such as `+91`                                                                                                                                                                                        |
| `vendorPocNumber`      | string                        | national phone number; combined with the country code and validated with `libphonenumber-js`                                                                                                                      |

```json
{
  "name": "The Kasauli Pines",
  "destination": "Himachal",
  "location": "Kasauli",
  "typeId": "b5c1e0d2-…",
  "hotelCategoryId": "0c33e7a1-…",
  "starRating": 4,
  "roomOptionIds": ["2f3b…", "8a1c…"],
  "mapPinUrl": "https://www.google.com/maps/search/?api=1&query=Kasauli",
  "amenityIds": ["9d1e…", "77ac…"],
  "photos": [{ "url": "https://example.com/photo.jpg", "tag": "Exterior", "alt": "Exterior view" }],
  "status": "Active",
  "vendorPocName": "Rohit Thakur",
  "vendorPocCountryCode": "+91",
  "vendorPocNumber": "9816044210"
}
```

### `GET /supply/stays/options`

Returns all option groups for form selects, checkboxes, and filters.

**Response `200`**

```json
{
  "data": {
    "types": [{ "id": "…", "name": "Hotel" }],
    "hotelCategories": [{ "id": "…", "name": "Premium" }],
    "roomOptions": [{ "id": "…", "name": "4 Bed Dorm" }],
    "amenities": [{ "id": "…", "name": "Wifi" }]
  }
}
```

### `POST /supply/stays/amenities`

Creates a custom amenity option in `supply_options` (category `amenity`). An
existing amenity with the same name (case-insensitive) is returned instead of
creating a duplicate.

**Request**

```json
{ "name": "Rooftop Cafe" }
```

**Response `201`**

```json
{ "data": { "id": "…", "name": "Rooftop Cafe" } }
```

### `GET /supply/stays`

Paginated list, sorted by `name` then `id`.

Query parameters (all optional):

| Param             | Default | Notes                                                                               |
| ----------------- | ------- | ----------------------------------------------------------------------------------- |
| `page`            | `1`     | integer ≥ 1                                                                         |
| `limit`           | `9`     | integer 1–50                                                                        |
| `q`               | —       | case-insensitive name search                                                        |
| `destination`     | —       | exact match                                                                         |
| `location`        | —       | exact match                                                                         |
| `typeId`          | —       | stay type option id                                                                 |
| `hotelCategoryId` | —       | hotel category option id                                                            |
| `starRating`      | —       | 1–5                                                                                 |
| `status`          | —       | `Active` or `Inactive`                                                              |
| `roomOptionIds`   | —       | repeatable; matches stays with any selected option (comma-separated also accepted)  |
| `amenityIds`      | —       | repeatable; matches stays with any selected amenity (comma-separated also accepted) |

**Response `200`**

```json
{
  "data": [
    {
      "id": "stay-kasauli-pines",
      "name": "The Kasauli Pines",
      "destination": "Himachal",
      "location": "Kasauli",
      "type": { "id": "…", "name": "Hotel" },
      "hotelCategory": { "id": "…", "name": "Premium" },
      "starRating": 4,
      "roomOptions": [
        { "id": "…", "name": "Single Sharing" },
        { "id": "…", "name": "Double Sharing" }
      ],
      "mapPinUrl": "https://www.google.com/maps/search/?api=1&query=Kasauli",
      "amenities": [
        { "id": "…", "name": "Wifi" },
        { "id": "…", "name": "Breakfast" }
      ],
      "photos": [{ "url": "https://example.com/photo.jpg", "tag": "Exterior" }],
      "status": "Active",
      "vendorPocName": "Rohit Thakur",
      "vendorPocCountryCode": "+91",
      "vendorPocNumber": "9816044210"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 9,
    "total": 12,
    "totalPages": 2,
    "facets": {
      "destinations": ["Himachal", "Ladakh", "Spiti", "Uttarakhand"],
      "locations": ["Auli", "Kasauli", "Kaza"]
    }
  }
}
```

`facets` lists destinations and locations present across the collection
(ignoring the current filters) for filter dropdowns. Option lists for type,
hotel category, room options, and amenities come from
`GET /supply/stays/options`.

### `POST /supply/stays`

Creates a stay.

**Response `201`**

```json
{ "data": { "id": "…", "name": "The Kasauli Pines", "…": "…" } }
```

Validation failures return `400 VALIDATION_ERROR` (Zod) or an application error
code such as `STAY_TYPE_INVALID` / `STAY_ROOM_OPTION_INVALID` when an option id
is missing or belongs to the wrong category (see
[`business-rules.md`](business-rules.md)).

### `PATCH /supply/stays/:id`

Replaces the stay payload (`Stay body`) and keeps the same id.

**Response `200`**

```json
{ "data": { "id": "…", "name": "Updated name", "…": "…" } }
```

- Unknown id → `404 STAY_NOT_FOUND`.
- Invalid payload or option id → `400`.

## Transports (`Supply`)

### Transport body

Used by `POST /supply/transports` and `PATCH /supply/transports/:id` (PATCH
replaces the full payload).

| Field         | Type    | Rules                                                                                                                     |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `name`        | string  | 2–120 chars                                                                                                               |
| `kind`        | string  | `Group Vehicle`, `Car`, or `Bike`                                                                                         |
| `drivenBy`    | string  | `Driver` or `Self`                                                                                                        |
| `capacity`    | integer | 1–1000                                                                                                                    |
| `description` | string  | optional, max 1000 chars (default `""`)                                                                                   |
| `photoUrl`    | string  | optional, empty or http(s) URL, max 500 chars; the form picks photos from the media gallery once the media service exists |

```json
{
  "name": "Himalayan Tempo Traveller",
  "kind": "Group Vehicle",
  "drivenBy": "Driver",
  "capacity": 12,
  "description": "Push-back seating and roof carrier for mountain routes.",
  "photoUrl": "https://example.com/vehicle.jpg"
}
```

### `GET /supply/transports`

Paginated list, sorted by `name` then `id`.

Query parameters (all optional):

| Param      | Default | Notes                             |
| ---------- | ------- | --------------------------------- |
| `page`     | `1`     | integer ≥ 1                       |
| `limit`    | `9`     | integer 1–50                      |
| `q`        | —       | case-insensitive name search      |
| `kind`     | —       | `Group Vehicle`, `Car`, or `Bike` |
| `drivenBy` | —       | `Driver` or `Self`                |

**Response `200`**

```json
{
  "data": [
    {
      "id": "transport-himalayan-tempo-traveller",
      "name": "Himalayan Tempo Traveller",
      "kind": "Group Vehicle",
      "drivenBy": "Driver",
      "capacity": 12,
      "description": "Push-back seating and roof carrier for mountain routes.",
      "photoUrl": "https://example.com/vehicle.jpg"
    }
  ],
  "meta": { "page": 1, "limit": 9, "total": 6, "totalPages": 1 }
}
```

### `POST /supply/transports`

Creates a transport.

**Response `201`**

```json
{ "data": { "id": "…", "name": "Himalayan Tempo Traveller", "…": "…" } }
```

### `PATCH /supply/transports/:id`

Replaces the transport payload and keeps the same id.

**Response `200`**

```json
{ "data": { "id": "…", "name": "Updated name", "…": "…" } }
```

- Unknown id → `404 TRANSPORT_NOT_FOUND`.
- Invalid payload → `400` (`VALIDATION_ERROR` or a `TRANSPORT_*` domain code).

## Activities (`Supply`)

### Activity body

Used by `POST /supply/activities` and `PATCH /supply/activities/:id` (PATCH
replaces the full payload).

| Field             | Type     | Rules                                                                                                                                      |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`            | string   | 2–120 chars                                                                                                                                |
| `destination`     | string   | 1–80 chars (dropdown later via destination management)                                                                                     |
| `category`        | string   | one of `Sightseeing`, `Excursion`, `Adventure`, `Experience`, `Culture`, `Food`, `Nightlife`, `Theme Park`, `Trek`, `Wildlife`, `Wellness` |
| `startLocation`   | string   | 1–120 chars                                                                                                                                |
| `endLocation`     | string   | 1–120 chars                                                                                                                                |
| `durationMinutes` | integer  | `240` (Half Day, 4 Hrs) or `480` (Full Day, 8 Hrs); other values fail with `ACTIVITY_DURATION_INVALID`                                     |
| `description`     | string   | optional, max 1000 chars (default `""`)                                                                                                    |
| `photos`          | string[] | optional, max 20 http(s) URLs; the form picks photos from the media gallery once the media service exists                                  |

```json
{
  "name": "Kasauli Heritage Walk",
  "destination": "Himachal",
  "category": "Sightseeing",
  "startLocation": "Mall Road, Kasauli",
  "endLocation": "Gilbert Trail, Kasauli",
  "durationMinutes": 240,
  "description": "A guided walk through colonial-era churches and pine lanes.",
  "photos": ["https://example.com/activity.jpg"]
}
```

### `GET /supply/activities`

Paginated list, sorted by `name` then `id`.

Query parameters (all optional):

| Param             | Default | Notes                          |
| ----------------- | ------- | ------------------------------ |
| `page`            | `1`     | integer ≥ 1                    |
| `limit`           | `9`     | integer 1–50                   |
| `q`               | —       | case-insensitive name search   |
| `destination`     | —       | exact match                    |
| `category`        | —       | one of the activity categories |
| `durationMinutes` | —       | `240` or `480`                 |

**Response `200`**

```json
{
  "data": [
    {
      "id": "activity-kasauli-heritage-walk",
      "name": "Kasauli Heritage Walk",
      "destination": "Himachal",
      "category": "Sightseeing",
      "startLocation": "Mall Road, Kasauli",
      "endLocation": "Gilbert Trail, Kasauli",
      "durationMinutes": 240,
      "description": "A guided walk through colonial-era churches and pine lanes.",
      "photos": ["https://example.com/activity.jpg"]
    }
  ],
  "meta": {
    "page": 1,
    "limit": 9,
    "total": 13,
    "totalPages": 2,
    "facets": { "destinations": ["Himachal", "Ladakh", "Spiti", "Uttarakhand"] }
  }
}
```

`facets.destinations` lists destinations present across the collection
(ignoring current filters) for the destination filter dropdown.

### `POST /supply/activities`

Creates an activity.

**Response `201`**

```json
{ "data": { "id": "…", "name": "Kasauli Heritage Walk", "…": "…" } }
```

### `PATCH /supply/activities/:id`

Replaces the activity payload and keeps the same id.

**Response `200`**

```json
{ "data": { "id": "…", "name": "Updated name", "…": "…" } }
```

- Unknown id → `404 ACTIVITY_NOT_FOUND`.
- Invalid payload/duration → `400` (`VALIDATION_ERROR` or an `ACTIVITY_*` domain
  code).

## Error envelope

All errors return JSON:

```json
{
  "error": {
    "code": "UPPER_SNAKE_CASE",
    "message": "Human-readable message",
    "details": []
  }
}
```

`details` is optional.

### `404 ROUTE_NOT_FOUND`

```json
{
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Route GET /missing was not found."
  }
}
```

### `500 INTERNAL_SERVER_ERROR`

```json
{
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "An unexpected error occurred."
  }
}
```
