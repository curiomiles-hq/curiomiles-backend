# API Reference

Base path: `/api/v1`. All requests and responses are JSON.

Authentication: all routes require `Authorization: Bearer <accessToken>` except
`POST /auth/google` and `GET /health`. Missing/invalid tokens return
`401 AUTHENTICATION_REQUIRED` / `401 INVALID_TOKEN`.

Identifiers: documents use MongoDB's default `_id` ObjectId. API responses
serialize it as the string field `id` (24-character hex ObjectId), and every
`:id` path parameter and reference field (`typeId`, `categoryId`,
`departmentId`, etc.) expects that same MongoDB `_id` string. There is no
separate custom id field; malformed ObjectId values behave as not found.

Collections:

- `supply_stays` — stay records; taxonomy fields store option `_id` strings. All
  collections use MongoDB's default `_id`; there is no custom `id` field.
- `supply_options` — master options for stay types, hotel categories, room
  options, amenities, transport kinds, transport driven-by options, and activity
  categories (custom amenities are stored here too).
- `supply_transports` — transport records (name, `kindId`, `drivenById`,
  capacity, description, photo URL).
- `supply_activities` — activity records (name, destination, `categoryId`,
  start/end location, duration in minutes, description, photo URLs).
- `users` — internal users (first name, last name, phone, unique email,
  `departmentId`, `designationId`; `googleId` is linked on first Google SSO
  login).
- `departments` / `designations` — access-control masters referenced by users
  and permission rules.
- `permission_rules` — permission key lists targeted at a department or
  designation (unique `{ targetType, targetId }`).
- `countries`, `geoPlaces`, `geoPlaceNames`, `geoPlaceRelations`,
  `geoFeatureClasses`, `geoFeatureCodes` — multi-country GeoNames geographical
  master + internal places (see Destination module below).
- `destinationCategories`, `destinations`, `importJobs`, `auditLogs` — curated
  destination taxonomy, destinations, import job history, and audit trail.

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

## Supply options (`Supply`)

Option categories: `stay_type`, `hotel_category`, `room_option`, `amenity`,
`transport_kind`, `transport_driven_by`, `activity_category`.

### `GET /supply/options`

Returns all option groups for forms and the Supply Options page.

**Response `200`**

```json
{
  "data": {
    "stayTypes": [{ "id": "…", "name": "Hotel" }],
    "hotelCategories": [{ "id": "…", "name": "Premium" }],
    "roomOptions": [{ "id": "…", "name": "Double Sharing" }],
    "amenities": [{ "id": "…", "name": "Wifi" }],
    "transportKinds": [{ "id": "…", "name": "Group Vehicle" }],
    "transportDrivenBy": [{ "id": "…", "name": "Driver" }],
    "activityCategories": [{ "id": "…", "name": "Sightseeing" }]
  }
}
```

### `POST /supply/options`

Creates an option in a category. Names are trimmed, 1–60 chars, and unique per
category (case-insensitive).

**Request**

```json
{ "category": "activity_category", "name": "Pottery Workshop" }
```

**Response `201`**

```json
{ "data": { "id": "…", "category": "activity_category", "name": "Pottery Workshop" } }
```

- Duplicate name in the category → `409 SUPPLY_OPTION_NAME_TAKEN`.
- Invalid category/name → `400` (`VALIDATION_ERROR` or `SUPPLY_OPTION_*` code).

### `PATCH /supply/options/:id`

Renames an option, keeping its id and category.

**Request**

```json
{ "name": "Pottery & Clay Workshop" }
```

**Response `200`**

```json
{ "data": { "id": "…", "category": "activity_category", "name": "Pottery & Clay Workshop" } }
```

- Unknown or malformed ObjectId → `404 SUPPLY_OPTION_NOT_FOUND`.
- Duplicate name in the category → `409 SUPPLY_OPTION_NAME_TAKEN`.

### `DELETE /supply/options/:id`

Deletes an unused option.

**Response `200`**

```json
{ "data": { "id": "…" } }
```

- Unknown or malformed ObjectId → `404 SUPPLY_OPTION_NOT_FOUND`.
- Referenced by a stay, transport, or activity → `409 SUPPLY_OPTION_IN_USE`.

## Authentication

### `POST /auth/google`

Public Google SSO login. The frontend obtains a Google Identity Services ID
token and sends it here; only `@curiomiles.com` (or
`GOOGLE_ALLOWED_DOMAIN`) accounts already onboarded in `users` can sign in.

**Request**

```json
{ "idToken": "google-id-token" }
```

**Response `200`**

```json
{
  "data": {
    "accessToken": "jwt…",
    "tokenType": "Bearer",
    "expiresIn": "8h",
    "user": {
      "id": "6b30a907e707a76544314952",
      "firstName": "Pratiyush",
      "lastName": "Ray",
      "phoneCountryCode": "+91",
      "phoneNumber": "9816044210",
      "email": "pratiyush@curiomiles.com",
      "designation": { "id": "…", "name": "Founder" },
      "department": { "id": "…", "name": "Management" }
    },
    "permissions": ["supply.stays", "supply.transport", "…"]
  }
}
```

Errors: `503 SSO_NOT_CONFIGURED`, `401 INVALID_GOOGLE_TOKEN`,
`403 SSO_EMAIL_NOT_VERIFIED`, `403 SSO_DOMAIN_NOT_ALLOWED`,
`403 SSO_ACCOUNT_NOT_PROVISIONED`, `403 GOOGLE_ACCOUNT_MISMATCH`.

### `GET /auth/me`

Requires Bearer token. Returns `{ data: { user, permissions } }` for the
authenticated user (re-resolving effective permissions); missing user →
`401 ACCOUNT_INACTIVE`.

## Stays (`Supply`)

### Stay body

Used by `POST /supply/stays` and `PATCH /supply/stays/:id` (PATCH replaces the
full payload). Taxonomy IDs come from `GET /supply/stays/options` (or the
combined `GET /supply/options`).

| Field                  | Type                          | Rules                                                                                                                                                                                                             |
| ---------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                 | string                        | 2–120 chars                                                                                                                                                                                                       |
| `destinationId`        | string \| null                | optional curated destination id attached from Destination service; when present its name replaces `destination`                                                                                                   |
| `destination`          | string                        | 1–160 chars (required; legacy text remains supported without an attached id)                                                                                                                                      |
| `locationId`           | string \| null                | optional curated destination id attached for the location field                                                                                                                                                   |
| `location`             | string                        | optional, max 160 chars (legacy/location display text; synced from attached destination when `locationId` is provided)                                                                                            |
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
  "typeId": "6b30304fe707a76544310da0",
  "hotelCategoryId": "6b30304fe707a76544310da1",
  "starRating": 4,
  "roomOptionIds": ["6b30304fe707a76544310da2", "6b30304fe707a76544310da3"],
  "mapPinUrl": "https://www.google.com/maps/search/?api=1&query=Kasauli",
  "amenityIds": ["6b30304fe707a76544310da4", "6b30304fe707a76544310da5"],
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

Paginated list, sorted by `name` then MongoDB `_id` (serialized as `id`).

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
      "id": "6b302290e707a765443106ce",
      "name": "The Kasauli Pines",
      "destinationId": "6b30a907e707a76544314960",
      "destination": "Himachal",
      "locationId": "6b30a907e707a76544314961",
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

- Unknown or malformed ObjectId → `404 STAY_NOT_FOUND`.
- Invalid payload or option id → `400`.

## Transports (`Supply`)

### Transport body

Used by `POST /supply/transports` and `PATCH /supply/transports/:id` (PATCH
replaces the full payload).

| Field         | Type    | Rules                                                                                                                     |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `name`        | string  | 2–120 chars                                                                                                               |
| `kindId`      | string  | existing option id in category `transport_kind` (seed values: Group Vehicle, Car, Bike)                                   |
| `drivenById`  | string  | existing option id in category `transport_driven_by` (seed values: Driver, Self)                                          |
| `capacity`    | integer | 1–1000                                                                                                                    |
| `description` | string  | optional, max 1000 chars (default `""`)                                                                                   |
| `photoUrl`    | string  | optional, empty or http(s) URL, max 500 chars; the form picks photos from the media gallery once the media service exists |

```json
{
  "name": "Himalayan Tempo Traveller",
  "kindId": "…",
  "drivenById": "…",
  "capacity": 12,
  "description": "Push-back seating and roof carrier for mountain routes.",
  "photoUrl": "https://example.com/vehicle.jpg"
}
```

### `GET /supply/transports`

Paginated list, sorted by `name` then MongoDB `_id` (serialized as `id`).

Query parameters (all optional):

| Param        | Default | Notes                           |
| ------------ | ------- | ------------------------------- |
| `page`       | `1`     | integer ≥ 1                     |
| `limit`      | `9`     | integer 1–50                    |
| `q`          | —       | case-insensitive name search    |
| `kindId`     | —       | `transport_kind` option id      |
| `drivenById` | —       | `transport_driven_by` option id |

**Response `200`**

```json
{
  "data": [
    {
      "id": "6b303444e707a76544311071",
      "name": "Himalayan Tempo Traveller",
      "kind": { "id": "…", "name": "Group Vehicle" },
      "drivenBy": { "id": "…", "name": "Driver" },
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

- Unknown or malformed ObjectId → `404 TRANSPORT_NOT_FOUND`.
- Invalid payload, unknown option id, or wrong-category option id → `400`
  (`VALIDATION_ERROR` or a `TRANSPORT_*` domain code).

## Activities (`Supply`)

### Activity body

Used by `POST /supply/activities` and `PATCH /supply/activities/:id` (PATCH
replaces the full payload).

| Field             | Type           | Rules                                                                                                                                                                           |
| ----------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`            | string         | 2–120 chars                                                                                                                                                                     |
| `destinationId`   | string \| null | optional curated destination id attached from Destination service; when present its name replaces `destination`                                                                 |
| `destination`     | string         | 1–160 chars (required; legacy text remains supported without an attached id)                                                                                                    |
| `categoryId`      | string         | existing option id in category `activity_category` (seed values: Sightseeing, Excursion, Adventure, Experience, Culture, Food, Nightlife, Theme Park, Trek, Wildlife, Wellness) |
| `startLocationId` | string \| null | optional curated destination id attached for start location                                                                                                                     |
| `startLocation`   | string         | 1–160 chars (synced from attached destination when `startLocationId` is provided)                                                                                               |
| `endLocationId`   | string \| null | optional curated destination id attached for end location                                                                                                                       |
| `endLocation`     | string         | 1–160 chars (synced from attached destination when `endLocationId` is provided)                                                                                                 |
| `durationMinutes` | integer        | `240` (Half Day, 4 Hrs) or `480` (Full Day, 8 Hrs); other values fail with `ACTIVITY_DURATION_INVALID`                                                                          |
| `description`     | string         | optional, max 1000 chars (default `""`)                                                                                                                                         |
| `photos`          | string[]       | optional, max 20 http(s) URLs; the form picks photos from the media gallery once the media service exists                                                                       |

```json
{
  "name": "Kasauli Heritage Walk",
  "destination": "Himachal",
  "categoryId": "…",
  "startLocation": "Mall Road, Kasauli",
  "endLocation": "Gilbert Trail, Kasauli",
  "durationMinutes": 240,
  "description": "A guided walk through colonial-era churches and pine lanes.",
  "photos": ["https://example.com/activity.jpg"]
}
```

### `GET /supply/activities`

Paginated list, sorted by `name` then MongoDB `_id` (serialized as `id`).

Query parameters (all optional):

| Param             | Default | Notes                         |
| ----------------- | ------- | ----------------------------- |
| `page`            | `1`     | integer ≥ 1                   |
| `limit`           | `9`     | integer 1–50                  |
| `q`               | —       | case-insensitive name search  |
| `destination`     | —       | exact match                   |
| `categoryId`      | —       | `activity_category` option id |
| `durationMinutes` | —       | `240` or `480`                |

**Response `200`**

```json
{
  "data": [
    {
      "id": "6b30367ee707a765443111e5",
      "name": "Kasauli Heritage Walk",
      "destinationId": "6b30a907e707a76544314960",
      "destination": "Himachal",
      "category": { "id": "…", "name": "Sightseeing" },
      "startLocationId": "6b30a907e707a76544314961",
      "startLocation": "Mall Road, Kasauli",
      "endLocationId": "6b30a907e707a76544314962",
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

- Unknown or malformed ObjectId → `404 ACTIVITY_NOT_FOUND`.
- Invalid payload/duration/unknown option id → `400` (`VALIDATION_ERROR` or an
  `ACTIVITY_*` domain code).

## Users

### User body

Used by `POST /users` and `PATCH /users/:id` (PATCH replaces the full payload).

| Field              | Type   | Rules                                                                                    |
| ------------------ | ------ | ---------------------------------------------------------------------------------------- |
| `firstName`        | string | 1–60 chars                                                                               |
| `lastName`         | string | 1–60 chars                                                                               |
| `phoneCountryCode` | string | calling code such as `+91`                                                               |
| `phoneNumber`      | string | national phone number; combined with country code and validated with `libphonenumber-js` |
| `email`            | string | valid email, max 254 chars; stored lowercase; unique case-insensitively                  |
| `designationId`    | string | existing id in `designations` (otherwise `400 USER_DESIGNATION_INVALID`)                 |
| `departmentId`     | string | existing id in `departments` (otherwise `400 USER_DEPARTMENT_INVALID`)                   |

```json
{
  "firstName": "Rohit",
  "lastName": "Thakur",
  "phoneCountryCode": "+91",
  "phoneNumber": "9816044210",
  "email": "rohit.thakur@curiomiles.com",
  "designationId": "…",
  "departmentId": "…"
}
```

### `GET /users`

Paginated list, sorted by `firstName`, `lastName`, then MongoDB `_id` (serialized as `id`). Responses resolve
`departmentId`/`designationId` to `{ id, name }`.

Query parameters (all optional):

| Param           | Default | Notes                                                                        |
| --------------- | ------- | ---------------------------------------------------------------------------- |
| `page`          | `1`     | integer ≥ 1                                                                  |
| `limit`         | `9`     | integer 1–50                                                                 |
| `q`             | —       | case-insensitive search across first name, last name, and email (multi-term) |
| `departmentId`  | —       | department id                                                                |
| `designationId` | —       | designation id                                                               |

**Response `200`**

```json
{
  "data": [
    {
      "id": "6b303d77e707a76544311940",
      "firstName": "Aarav",
      "lastName": "Sharma",
      "phoneCountryCode": "+91",
      "phoneNumber": "9816044210",
      "email": "aarav.sharma@curiomiles.com",
      "designation": { "id": "…", "name": "Operations Executive" },
      "department": { "id": "…", "name": "Operations" }
    }
  ],
  "meta": { "page": 1, "limit": 9, "total": 6, "totalPages": 1 }
}
```

### `POST /users`

Creates a user.

**Response `201`**

```json
{ "data": { "id": "…", "firstName": "Rohit", "lastName": "Thakur", "…": "…" } }
```

- Duplicate email (case-insensitive) → `409 USER_EMAIL_TAKEN`.
- Invalid payload/phone → `400` (`VALIDATION_ERROR` or a `USER_*` domain code).

### `PATCH /users/:id`

Replaces the user payload and keeps the same id.

**Response `200`**

```json
{ "data": { "id": "…", "firstName": "Updated", "…": "…" } }
```

- Unknown or malformed ObjectId → `404 USER_NOT_FOUND`.
- Duplicate email → `409 USER_EMAIL_TAKEN`.
- Invalid payload/phone/department/designation → `400` (`VALIDATION_ERROR` or a
  `USER_*` domain code).

## Access control

### Departments and designations

`GET /access/departments` and `GET /access/designations` return
`{ data: [{ id, name }] }` sorted by name.

`POST /access/departments` / `POST /access/designations` with `{ "name": "…" }`
creates a record (`201 { data: { id, name } }`). Names are trimmed, 1–60 chars,
and unique case-insensitively.

`PATCH /access/departments/:id` / `PATCH /access/designations/:id` renames a
record (`200 { data: { id, name } }`).

`DELETE /access/departments/:id` / `DELETE /access/designations/:id` deletes an
unused record (`200 { data: { id } }`).

Errors:

- Duplicate name → `409 DEPARTMENT_NAME_TAKEN` / `DESIGNATION_NAME_TAKEN`.
- Unknown id → `404 DEPARTMENT_NOT_FOUND` / `DESIGNATION_NOT_FOUND`.
- Referenced by a user or permission rule → `409 DEPARTMENT_IN_USE` /
  `DESIGNATION_IN_USE`.
- Invalid name → `400 VALIDATION_ERROR` / `DEPARTMENT_NAME_INVALID` /
  `DESIGNATION_NAME_INVALID`.

### `GET /access/permissions`

Returns the permission catalog and all department/designation rules.

```json
{
  "data": {
    "catalog": [
      {
        "key": "supply.stays",
        "label": "Stays",
        "group": "tab",
        "description": "See the Stays tab under Supply."
      }
    ],
    "departments": [
      {
        "id": "…",
        "name": "Operations",
        "permissions": ["supply.stays", "supply.transport", "supply.activities", "supply.options"]
      }
    ],
    "designations": [
      { "id": "…", "name": "Operations Manager", "permissions": ["users.view", "users.manage"] }
    ]
  }
}
```

Permission keys: `supply.stays`, `supply.transport`, `supply.activities`,
`supply.options`, `users.view`, `users.manage`, `access.departments`,
`access.designations`, `access.permissions`.

### `PUT /access/permissions`

Upserts the rule for a target.

**Request**

```json
{
  "targetType": "department",
  "targetId": "…",
  "permissions": ["supply.stays", "supply.transport"]
}
```

**Response `200`**

```json
{
  "data": {
    "targetType": "department",
    "targetId": "…",
    "permissions": ["supply.stays", "supply.transport"]
  }
}
```

- Unknown permission key → `400 PERMISSION_KEY_INVALID`.
- Unknown target → `404 DEPARTMENT_NOT_FOUND` / `DESIGNATION_NOT_FOUND`.

### `GET /access/users/:userId/permissions`

Returns the effective permission keys for a user: the union of the rule for the
user's department and the rule for the user's designation (`users.manage`
implies `users.view`).

```json
{
  "data": {
    "userId": "…",
    "permissions": [
      "supply.stays",
      "supply.transport",
      "supply.activities",
      "supply.options",
      "users.view",
      "users.manage"
    ]
  }
}
```

- Unknown user → `404 USER_NOT_FOUND`.

Permission-based visibility is enforced on the frontend only for now (sidebar
links, route access, and actions such as onboarding/editing users); backend
endpoints require authentication (Bearer token) but do not reject requests
based on individual permission keys.

## Destination module

All Destination APIs require the existing Bearer token. Permission enforcement
is backend-side using effective department + designation rules:

| Permission                    | Grants                                                          |
| ----------------------------- | --------------------------------------------------------------- |
| `destination.read`            | Overview, Explore, All Places, My Destinations, Categories GETs |
| `destination.create`          | Create destination                                              |
| `destination.update`          | Edit destination, submit for review                             |
| `destination.verify`          | Verify pending destination                                      |
| `destination.publish`         | Publish verified destination                                    |
| `destination.archive`         | Archive destination                                             |
| `destination.category.manage` | Create/edit/deactivate categories                               |
| `destination.import.manage`   | Validate/start/list/detail/retry imports                        |

Missing permission returns `403 { "error": { "code": "PERMISSION_DENIED" } }`.

### Geo search

- `GET /geo/search` — query: `q`, `page` (default 1), `limit` (default 20,
  max 100), `featureClass`, `featureCode`, `countryCode`, `admin1Code`,
  `admin2Code`, `dataSource`, `verificationStatus`, `categoryId` (places linked
  to destinations in that category). Exact/normalized prefix/token/alternate-
  name matches, server-side paginated; response `{ data, meta: { page, limit,
total, totalPages, fuzzy } }`.
- `GET /geo/search/suggestions` — query `q` (required), `limit` (default 8,
  max 20); returns `{ data: [...] }` lightweight autocomplete items.
- `GET /geo/search/nearby` — query `latitude`, `longitude`, `radiusKm`
  (default 25, max 500), `limit` (default 20), optional feature/country filters;
  returns `{ data: [... with distanceKm], meta }` using a 2dsphere `$geoNear`.
- Search fallback note: without Atlas Search, arbitrary deep substring/fuzzy
  parity is not available; anchored indexed prefix/token/alternate matching and
  bounded prefix/Levenshtein typo fallback are used.

### Geographical places

- `GET /geo/places` — paginated list; same name/filter params as search; response
  `{ data: GeoPlaceSummary[], meta }` with `id`, `geonameId`, `name`,
  `featureClass`, `featureCode`, `featureClassName`, `featureCodeName`,
  `countryCode/Name`, admin codes/names, lat/lng, elevation, population,
  timezone, dataSource, verificationStatus.
- `GET /geo/places/:id` — full detail: adds asciiName, admin3/4 codes, feature
  description, sourceFile, modificationDate, importJobId, creator, alternate
  `names` (first 20 + totalAlternateNames), `relations`, and `ancestors`.
  Unknown/malformed id → `404 GEO_PLACE_NOT_FOUND`.
- `GET /geo/places/:id/children` — query `page`, `limit`, `featureClass`;
  administrative place returns ADM2/populated descendants by admin codes,
  generic places fall back to relation children.
- `GET /geo/places/:id/ancestors` — returns country + administrative ancestors
  (top-down) with id, type, name, feature code/codes.
- `GET /geo/places/:id/relations` — stored relations + derived admin parents:
  `{ data: [{ id, relationType, direction, place: GeoPlaceSummary }] }`.
- `GET /geo/places/:id/names` — paginated alternate/language-specific names:
  `{ data: [{ id, name, normalizedName, languageCode, isPreferred, isShort,
isColloquial, isHistoric }], meta }`.

### Countries and administration

- `GET /geo/countries` — query `q`, `page`, `limit` (max 500); paginated
  countries (`{ data: CountryDTO[], meta }`).
- `GET /geo/countries/:id` — country metadata: code, ISO codes, capital,
  continent, currency, phone, population, area, languages, languageNames,
  neighbours, timezones, geonameId. Unknown → `404 COUNTRY_NOT_FOUND`.
- `GET /geo/countries/:id/administrative-areas` — query `level` (1 default /
  2), `parentAdmin1Code` (for level 2), `page`, `limit`; paginated ADM1/ADM2
  place summaries.
- `GET /geo/administrative-areas/:id/children` — paginated children of an
  administrative area; non-administrative place → `400 GEO_NOT_ADMINISTRATIVE`.

### Feature metadata

- `GET /geo/feature-classes` — `{ data: [{ id, code, name, description }] }`.
- `GET /geo/feature-codes` — optional `featureClass` filter; `{ data: [{ id,
classCode, code, fullCode, name, description }] }`.

### Destination categories

- `GET /destination-categories` — query `includeInactive=true|false` (default
  true); returns flat sorted list with `parentName`:
  `{ data: [{ id, name, parentId, parentName, description, isActive, sortOrder,
createdAt, updatedAt }] }`.
- `POST /destination-categories` — body `{ name, parentId?, description?,
isActive?, sortOrder? }`; `201 { data }`; duplicate name →
  `409 DESTINATION_CATEGORY_NAME_TAKEN`; missing parent →
  `400 DESTINATION_CATEGORY_PARENT_INVALID`.
- `PATCH /destination-categories/:id` — partial fields above; supports rename,
  reparent (cycle detection `DESTINATION_CATEGORY_CYCLE`), deactivate via
  `isActive:false`; unknown → `404 DESTINATION_CATEGORY_NOT_FOUND`.

### Curated destinations

Destination body fields (create requires `name`, `categoryId`, `countryCode`,
`latitude`, `longitude`; optional `subcategoryId`, descriptions, tags, admin
fields, `cityName`, `address`, `geoPlaceId`, `sourceType`,
`externalReference`, `images: [{ url, alt? }]`, `highlights`,
`bestTimeToVisit`, `notes`, `status: draft|pending_review`). Images must be
http(s) URLs (max 20). Omitting `geoPlaceId` creates an internal geographical
place (no GeoNames ID); linking a `geoPlaceId` requires matching country.

- `GET /destinations` — paginated/filterable list: `page`, `limit`, `q`,
  `categoryId`, `subcategoryId`, `countryCode`, `status`, `verificationStatus`
  (`unverified|pending|verified`), `publicationStatus`
  (`draft|published|archived`), `createdBy`; response `{ data, meta }`.
- `GET /destinations/search` — same filters/pagination as list for search.
- `GET /destinations/overview` — live stats (`totalPlaces`, `totalCountries`,
  `totalStates`, `totalCitiesAndVillages`, `totalNaturalFeatures`,
  `totalCuratedDestinations`, `pendingDestinationReviews`,
  `totalImportedRecords`, `failedImportJobs`, `totalAlternateNames`,
  `totalInternalPlaces`), `recentActivity`, `recentImports`, `catalog.featureClasses`.
- `GET /destinations/:id` — full destination DTO with resolved category/
  subcategory/country/creator/linked geoPlace summary and workflow timestamps.
  Unknown → `404 DESTINATION_NOT_FOUND`.
- `POST /destinations` — creates curated destination; `201 { data }`. Errors:
  `400` validation/reference errors, `409 DESTINATION_DUPLICATE` (name+country),
  `409 GEO_PLACE_DUPLICATE` (nearby internal place). Records `destination.created`
  audit log.
- `PATCH /destinations/:id` — replaces destination payload fields (status
  unchanged); `200 { data }`; duplicate excluded self; audit
  `destination.updated`.
- `POST /destinations/:id/submit-review` — draft/archived → pending_review
  (`destination.update`).
- `POST /destinations/:id/verify` — pending_review → verified
  (`destination.verify`; else `400 DESTINATION_NOT_PENDING_REVIEW`).
- `POST /destinations/:id/publish` — verified → published (`destination.publish`;
  else `400 DESTINATION_NOT_VERIFIED`).
- `POST /destinations/:id/archive` — any non-archived → archived
  (`destination.archive`).

### Import management (`/admin/geo/imports`)

All endpoints require `destination.import.manage`.

- `POST /admin/geo/imports/validate` — body `{ countryCode: "IN" }`; returns
  `{ data: { countryCode, dataDir, valid, files: [{ name, required, exists,
recordCount? }], issues, warnings } }`.
- `POST /admin/geo/imports` — body `{ countryCode, dryRun? }`; `202 { data:
ImportJob }`; starts asynchronous streaming import; concurrent country job →
  `409 GEO_IMPORT_IN_PROGRESS`; dry run writes nothing.
- `GET /admin/geo/imports` — query `page`, `limit`, `status`, `countryCode`;
  `{ data: ImportJob[], meta }` newest first.
- `GET /admin/geo/imports/:id` — job detail with counters, stage/progress,
  start/completion times, capped `errorLog`; unknown → `404 IMPORT_JOB_NOT_FOUND`.
- `POST /admin/geo/imports/:id/retry` — creates a new job with `retryOf` for a
  failed/completed_with_errors job; non-retryable → `400 IMPORT_JOB_NOT_RETRYABLE`.

### Import commands

```bash
npm run geo:import -- --country IN
npm run geo:import -- --country IN --dry-run
npm run geo:import -- --country IN --data-dir /path/to/geonames
```

Requires `GEONAMES_DATA_DIR` (default `../../../destination-service`) or
`--data-dir`, and the `unzip` binary. Alternate names/hierarchy/timezone/language
files are optional metadata extras; core country dump + metadata files are
required. The importer preserves internal records, is idempotent, filters
alternate names to the imported country, and never auto-publishes destinations.

## Media gallery

All Media APIs require the Bearer token and backend permission `media.manage`
(missing permission → `403 PERMISSION_DENIED`).

Supported media are detected automatically from file magic bytes:

| Kind  | MIME types                                           | Default max size                     |
| ----- | ---------------------------------------------------- | ------------------------------------ |
| Image | `image/jpeg`, `image/png`, `image/webp`, `image/gif` | `MEDIA_MAX_UPLOAD_MB` (15 MB)        |
| Video | `video/mp4`, `video/webm`, `video/quicktime`         | `MEDIA_MAX_VIDEO_UPLOAD_MB` (200 MB) |

`MediaAsset` fields: `id`, `folderId`, `fileName`, `key`, `url`, `mimeType`,
`mediaType` (`image` | `video`), `sizeBytes`, `width`, `height`,
`durationSeconds`, `title`, `alt`, `destinationId`, `destinationName`, `tags`,
`source` (`internal` | `vendor`), `createdBy`,
`createdAt`, `updatedAt`. `url` is the S3/CDN link in production or the local
development media link (`http://localhost:<PORT>/api/v1/media/files/...`).

### Configuration and tags

- `GET /media/config` — returns `{ data: { directUpload, maxImageUploadMb,
maxVideoUploadMb } }`. `directUpload` is true when S3 storage is active; the
  frontend then uploads with presigned S3 PUTs, otherwise multipart uploads.
- `GET /media/tags` — optional `q` prefix filter; returns
  `{ data: [{ name, assetCount }] }` for upload tag suggestions. Tags are
  case-insensitively canonicalized on upload so duplicates are not created.

### Folders

- `GET /media/folders` — `{ data: [{ id, name, description, assetCount,
createdAt, updatedAt }] }` sorted by name.
- `POST /media/folders` — body `{ name, description? }`; `201 { data }`;
  duplicate case-insensitive name → `409 MEDIA_FOLDER_NAME_TAKEN`; invalid name
  → `400 VALIDATION_ERROR` / `MEDIA_FOLDER_NAME_INVALID`.
- `PATCH /media/folders/:id` — partial `{ name?, description? }`; `200 { data }`;
  unknown → `404 MEDIA_FOLDER_NOT_FOUND`; duplicate →
  `409 MEDIA_FOLDER_NAME_TAKEN`.
- `DELETE /media/folders/:id` — deletes the folder, its assets, and their stored
  objects; returns `{ data: { id } }`; unknown → `404 MEDIA_FOLDER_NOT_FOUND`.

### Assets

- `GET /media/assets` — query `folderId?`, `q?` (title/fileName/alt search, max
  120), `mediaType?` (`image` | `video`), `source?` (`internal` | `vendor`),
  `destinationId?`, `tag?`, `page` (≥1 default 1), `limit` (1–100 default 24);
  returns `{ data: MediaAsset[], meta: { page, limit, total, totalPages } }`
  newest first; unknown folder → `404 MEDIA_FOLDER_NOT_FOUND`.
- `POST /media/folders/:folderId/assets` — multipart upload used for local
  storage; fields `file` (required), `title` (required, 1–160), `alt?`,
  `destinationId?`, `source` (`internal` | `vendor`, default `internal`),
  `tags` (repeated fields or comma-separated), and optional `width`, `height`,
  `durationSeconds` (video). `201 { data: MediaAsset }`.
  Errors: `404 MEDIA_FOLDER_NOT_FOUND`, `400 MEDIA_UPLOAD_INVALID`,
  `400 MEDIA_ASSET_SIZE_INVALID`, `400 MEDIA_ASSET_TYPE_INVALID`,
  `400 MEDIA_ASSET_TITLE_INVALID`, `400 MEDIA_ASSET_DESTINATION_INVALID`,
  `400 MEDIA_ASSET_TAG_INVALID` / `MEDIA_ASSET_TAGS_INVALID`,
  `400 MEDIA_ASSET_SOURCE_INVALID`, `503 MEDIA_STORAGE_NOT_CONFIGURED` /
  `MEDIA_STORAGE_UNAVAILABLE`.
- `POST /media/uploads/presign` — S3 direct upload step 1 (JSON body)
  `{ folderId, fileName, contentType, sizeBytes, title, alt?, destinationId?,
tags?, source }`; returns `{ data: { uploadUrl, method: "PUT", headers:
{ "Content-Type": contentType }, key, expiresInSeconds } }`. Validates
  folder, media type/size, metadata, destination, and tags. Local storage →
  `503 MEDIA_DIRECT_UPLOAD_UNAVAILABLE`.
- `POST /media/uploads/complete` — S3 direct upload step 2 (JSON body)
  `{ folderId, key, fileName, title, alt?, destinationId?, tags?, source,
width?, height?, durationSeconds? }`;
  verifies the uploaded object exists, sniffs its leading bytes to confirm
  image/video type and extension, checks size, then persists and returns
  `201 { data: MediaAsset }`. Invalid or mismatched objects are deleted.
  Errors include `400 MEDIA_UPLOAD_OBJECT_NOT_FOUND`,
  `400 MEDIA_ASSET_TYPE_INVALID`, `400 MEDIA_ASSET_SIZE_INVALID`,
  `400 MEDIA_ASSET_KEY_INVALID`.
- `PATCH /media/assets/:id` — body `{ title?, alt?, destinationId?, tags?,
source? }` (explicit `destinationId: null` clears the destination; empty
  `alt` clears alt text); returns `200 { data: MediaAsset }` with updated
  metadata, canonical tags, and resolved `destinationName`. Unknown →
  `404 MEDIA_ASSET_NOT_FOUND`; invalid destination →
  `400 MEDIA_ASSET_DESTINATION_INVALID`; invalid fields →
  `400 VALIDATION_ERROR` / `MEDIA_ASSET_TITLE_INVALID` /
  `MEDIA_ASSET_TAG_INVALID`.
- `DELETE /media/assets/:id` — deletes the stored object and metadata; returns
  `{ data: { id } }`; unknown → `404 MEDIA_ASSET_NOT_FOUND`.

## Products

All Product APIs require the Bearer token and backend permission
`product.manage` (missing permission → `403 PERMISSION_DENIED`).

`Product` fields: `id`, `title`, `slug`, `tripUrl`
(`https://curiomiles.com/trip/<slug>`), `operatedBy` (`in_house` | `partner` |
`dmc`), `dmcName`, `productLink`, `visibility` (`public` | `internal`),
`lifecycle` (`draft` | `published`, read-only), `productCode`, `productType`
(`community` | `customised`), `departureMode` (`fixed_dates` for community,
`on_request` for customised; read-only), `destinationIds`, `destinations`
(`{ id, name, isPrimary }[]`), `primaryDestinationId`, `startPoint`,
`endPoint`, `minAge`, `maxAge`, `minGroupSize`, `maxGroupSize`, `womenOnly`,
`eventActivityId`, `eventActivityName`, `audienceIds`, `audiences`
(`{ id, name }[]`), `themeIds`, `themes`, `metaTitle`, `metaDescription`,
`vibeTitle` (Title input under the “Vibe of this Product” heading, default
`Is this trip for me?`), `packages` (`{ tier: "budget" | "standard" |
"premium", displayName }[]`), `itinerary` (`{ startEndType, days }` with shared
day fields including `overnightDestinationId`/`overnightDestinationName` and
per-tier ordered `items` mixing stays, transfers, activities, notes, and meals,
or `null`), `inclusionExclusionFaq` (`{ inclusions, exclusions, faqs }` with
shared toggles and per-tier content, or `null`), `media` (`{ desktop, mobile }`
with resolved image `items` and `cover` `{ type, mediaIds, items }`, or `null`),
`activityRatings`
(`{ categoryId, categoryName, stars }[]`),
`createdBy`, `updatedBy`, `publishedBy`, `publishedAt`, `createdAt`,
`updatedAt`.

### Product body

Create (`POST /products`) and update (`PATCH /products/:id`) accept the same
fields:

```json
{
  "title": "Kasauli Weekend Escape",
  "slug": "kasauli-weekend-escape",
  "operatedBy": "in_house",
  "dmcName": "",
  "productLink": "",
  "visibility": "public",
  "productCode": "CM-KASAULI-01",
  "productType": "community",
  "destinationIds": ["<destinationId>", "<destinationId>"],
  "primaryDestinationId": "<destinationId>",
  "startPoint": "Delhi",
  "endPoint": "Delhi",
  "minAge": 18,
  "maxAge": 60,
  "minGroupSize": 2,
  "maxGroupSize": 12,
  "womenOnly": false,
  "eventActivityId": "<activityId>",
  "audienceIds": ["<audienceId>"],
  "themeIds": ["<themeId>"],
  "metaTitle": "Kasauli Weekend Escape",
  "metaDescription": "A weekend in the hills.",
  "vibeTitle": "Is this trip for me?",
  "packages": [{ "tier": "budget", "displayName": "Essential" }],
  "itinerary": {
    "startEndType": "starts_day_1",
    "days": [
      {
        "kind": "day",
        "dayNumber": 1,
        "title": "Arrival",
        "overnightDestinationId": "<destinationId>",
        "description": "Settle in and explore.",
        "tiers": {
          "budget": {
            "items": [
              { "type": "stay", "stayId": "<stayId>" },
              { "type": "meals", "meals": ["breakfast", "dinner"] }
            ]
          },
          "standard": { "items": [] },
          "premium": { "items": [] }
        }
      }
    ]
  },
  "inclusionExclusionFaq": {
    "inclusions": {
      "sameForAll": false,
      "tiers": {
        "budget": {
          "items": ["Handpicked stays", "Daily breakfast"],
          "specialNotes": [
            { "heading": "Permit requirements", "summary": "Inner line permits are arranged." }
          ]
        },
        "standard": { "items": [], "specialNotes": [] },
        "premium": { "items": [], "specialNotes": [] }
      }
    },
    "exclusions": {
      "sameForAll": true,
      "tiers": {
        "budget": { "items": ["Airfare"], "specialNotes": [] },
        "standard": { "items": ["Airfare"], "specialNotes": [] },
        "premium": { "items": ["Airfare"], "specialNotes": [] }
      }
    },
    "faqs": {
      "sameForAll": true,
      "tiers": {
        "budget": [{ "question": "Is airport pickup included?", "answer": "Yes." }],
        "standard": [{ "question": "Is airport pickup included?", "answer": "Yes." }],
        "premium": [{ "question": "Is airport pickup included?", "answer": "Yes." }]
      }
    }
  },
  "media": {
    "desktop": {
      "items": ["<imageMediaAssetId>", "<imageMediaAssetId>"],
      "cover": {
        "type": "image_carousel",
        "mediaIds": ["<imageMediaAssetId>", "<imageMediaAssetId>"]
      }
    },
    "mobile": {
      "items": ["<imageMediaAssetId>"],
      "cover": { "type": "video", "mediaIds": ["<videoMediaAssetId>"] }
    }
  },
  "activityRatings": [{ "categoryId": "<activityCategoryOptionId>", "stars": 5 }]
}
```

`slug` is derived from the title when omitted/blank; `operatedBy`, `visibility`, and `productType`
have no preselected default. `dmcName` and an http(s)
`productLink` are required only when `operatedBy` is `dmc`. Lifecycle is
server-managed (starts `draft`; ignored if sent by clients). `destinationIds`
must resolve through the Destination service and include `primaryDestinationId`.
`eventActivityId` must resolve through Activities. `audienceIds` and `themeIds`
must resolve from the option collections below. `vibeTitle` defaults to `Is this trip for me?` when omitted (1–160 chars).
`packages` is optional on product create/update: omitting it creates a draft
with `[]` on POST and preserves existing tiers on PATCH; when supplied it may
contain 0–3 unique tiers from `budget`/`standard`/`premium` (canonical order is
returned; an explicit empty list clears draft tiers) with optional `displayName`
(1–60 chars, defaults to Budget / Standard / Premium). At least one tier is
required to publish (see publishing checks). `itinerary` is optional on create/update (omitted creates `null` on POST and
preserves the existing itinerary on PATCH; when supplied it is validated as
below). `inclusionExclusionFaq` is optional on create/update: omitting it creates
`null` on POST and preserves existing content on PATCH; each section defaults
`sameForAll: false` with empty per-tier content. When a section's `sameForAll`
is `true`, the canonical `budget` tier content is mirrored to `standard` and
`premium` on save. Inclusions/exclusions accept up to 50 items (1–300 chars) and
up to 20 special notes (`heading` 1–160, `summary` 1–1000) per tier; FAQs accept
up to 50 entries (`question` 1–300, `answer` 1–2000) per tier.
`media` is optional on create/update (omitted creates `null` on POST and
preserves existing media on PATCH). Each viewport (`desktop`, `mobile`) requires
1–30 unique image asset ids in `items` and a `cover`: `single_image` (exactly 1
image id from `items`), `image_carousel` (2–10 unique image ids from `items`), or
`video` (exactly 1 video asset id from Media Gallery). Image ids must resolve
to Media Gallery image assets; video cover ids must resolve to video assets.
`activityRatings.categoryId` values must be `activity_category` options
from Supply Options; stars are 1–5 and each category can be rated once.

### Product endpoints

- `GET /products` — query `page` (≥1, default 1), `limit` (1–50, default 12),
  `q` (title/slug/product code), `lifecycle`, `visibility`, `operatedBy`,
  `productType`, `departureMode`, `destinationId`, `audienceId`, `themeId`;
  returns `{ data: Product[], meta: { page, limit, total, totalPages } }`
  sorted by `updatedAt` desc.
- `POST /products` — create (`201 { data: Product }`); unique slug/code
  conflicts → `409 PRODUCT_SLUG_TAKEN` / `PRODUCT_CODE_TAKEN`.
- `GET /products/:id` — `200 { data: Product }`; unknown →
  `404 PRODUCT_NOT_FOUND`.
- `PATCH /products/:id` — update product fields, preserving lifecycle and
  publication metadata (`200 { data: Product }`); unknown →
  `404 PRODUCT_NOT_FOUND`.
- `PUT /products/:id/packages` — replace package tiers with body
  `{ packages: [{ tier, displayName? }] }`; drafts may save `packages: []` and
  clear tiers (publishing still requires at least one tier); tiers must be
  unique `budget`/`standard`/`premium` (`400 PRODUCT_PACKAGE_TIER_DUPLICATE`;
  invalid tier → `400 VALIDATION_ERROR`); blank/invalid display name →
  `400 PRODUCT_PACKAGE_NAME_INVALID` / `VALIDATION_ERROR`; returns
  `200 { data: Product }` with tiers in canonical order; unknown product →
  `404 PRODUCT_NOT_FOUND`.
- `PUT /products/:id/itinerary` — replace the shared itinerary with body
  `{ startEndType, days }`. `startEndType` is `starts_day_1`,
  `starts_day_1_end_day`, `overnight_start_end_day`, or `overnight_start`.
  Days must match the pattern (`start` first when overnight start, numbered
  `day` entries 1..N, `end` last when end day selected); each day has `title`
  (1–160), optional `overnightDestinationId` (must be one of the product's
  selected `destinationIds`, or `null`), optional `description` (≤2000), and
  `tiers: { budget, standard, premium }`, where each tier has an ordered
  `items` array of up to 50 discriminated items: `{ type: "stay", stayId }`,
  `{ type: "transfer", startDestinationId, startName, endDestinationId,
endName, mode }` (`airways`/`waterways`/`railways`/`roadways`),
  `{ type: "activity", activityId, leisure? }` (`leisure` boolean defaults
  to `false`; `true` marks an activity the customer does on their own),
  `{ type: "note", note }` (1–500 chars),
  or `{ type: "meals", meals }` (`breakfast`/`lunch`/`dinner` subset). Item
  order is preserved across types. Returns `200 { data: Product }` with each
  each day including `overnightDestinationId` and resolved
  `overnightDestinationName`, stay item expanded to `{ type, stayId, name,
destination, location, starRating, typeName }`, activity items to
  `{ type, activityId, leisure, name, destination, categoryName,
durationMinutes }`, and transfer items to
  `{ type, startDestinationId, startDestinationName, startName,
endDestinationId, endDestinationName, endName, mode }`. Invalid references
  fail with `400 PRODUCT_ITINERARY_STAY_INVALID` /
  `PRODUCT_ITINERARY_ACTIVITY_INVALID` / `PRODUCT_ITINERARY_TRANSFER_INVALID`;
  invalid items fail with `400 PRODUCT_ITINERARY_ITEM_INVALID` /
  `PRODUCT_ITINERARY_NOTE_INVALID` / `PRODUCT_ITINERARY_MEAL_INVALID`; an
  overnight destination outside the product's selected destinations fails with
  `400 PRODUCT_ITINERARY_OVERNIGHT_INVALID`; invalid structure fails with `400 PRODUCT_ITINERARY_STRUCTURE_INVALID` /
  `PRODUCT_ITINERARY_DAYS_REQUIRED` / `PRODUCT_ITINERARY_DAY_ORDER_INVALID`;
  unknown product → `404 PRODUCT_NOT_FOUND`.
- `PUT /products/:id/inclusion-exclusion-faq` — replace `inclusionExclusionFaq`
  with body `{ inclusions?, exclusions?, faqs? }` using the shape and limits
  above (same-for-all sections mirror `budget` content to all tiers). Returns
  `200 { data: Product }`; invalid sections/items/notes/FAQs fail with
  `400 PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID` / `PRODUCT_INCLUSION_INVALID` /
  `PRODUCT_EXCLUSION_INVALID` / `PRODUCT_FAQ_INVALID` (shape errors may also
  surface as `400 VALIDATION_ERROR`); unknown product → `404 PRODUCT_NOT_FOUND`.
- `PUT /products/:id/media` — replace product media with body
  `{ desktop: { items, cover }, mobile: { items, cover } }` using the limits and
  cover rules above. Returns `200 { data: Product }` with resolved image/video
  summaries; errors: `PRODUCT_MEDIA_INVALID`,
  `PRODUCT_MEDIA_ITEMS_REQUIRED`, `PRODUCT_MEDIA_COVER_REQUIRED`,
  `PRODUCT_MEDIA_COVER_INVALID`, `PRODUCT_MEDIA_ITEM_INVALID`,
  `PRODUCT_MEDIA_VIDEO_COVER_INVALID` (400); unknown product →
  `404 PRODUCT_NOT_FOUND`.
- `GET /products/:id/publishing-checks` — return the publishing checklist
  `{ ready, passed, total, checks }` where each check is
  `{ key, label, step (1–5), passed, message }`. Checks cover Product Details,
  Packages, Itinerary, Inclusions, Exclusions, FAQs, Desktop Images, Mobile
  Images, Desktop Cover, and Mobile Cover. Unknown → `404 PRODUCT_NOT_FOUND`.
- `POST /products/:id/save-draft` — save the current product as a draft
  (`200 { data: Product }`, audit log `product.draft_saved`); already published
  → `400 PRODUCT_LIFECYCLE_INVALID`; unknown → `404 PRODUCT_NOT_FOUND`.
- `POST /products/:id/publish` — move `draft` → `published` only after all
  publishing checks pass (`PRODUCT_DETAILS_INCOMPLETE`,
  `PRODUCT_PACKAGES_REQUIRED`, `PRODUCT_ITINERARY_REQUIRED`,
  `PRODUCT_INCLUSIONS_REQUIRED`, `PRODUCT_EXCLUSIONS_REQUIRED`,
  `PRODUCT_FAQ_REQUIRED`, `PRODUCT_MEDIA_ITEMS_REQUIRED`,
  `PRODUCT_MEDIA_COVER_REQUIRED`), recording `publishedBy`/`publishedAt`
  (`200 { data: Product }`); repeat → `400 PRODUCT_LIFECYCLE_INVALID`; unknown
  → `404 PRODUCT_NOT_FOUND`.
- `GET /products/audiences` / `GET /products/themes` — return seeded/saved
  options ordered by `sortOrder`:
  `{ data: [{ id, name, sortOrder }] }`.
- `POST /products/audiences` / `POST /products/themes` — body `{ name }`
  (`201 { data }`); duplicate case-insensitive name →
  `409 PRODUCT_AUDIENCE_NAME_TAKEN` / `PRODUCT_THEME_NAME_TAKEN`; invalid name
  → `400 VALIDATION_ERROR` / `PRODUCT_AUDIENCE_NAME_INVALID` /
  `PRODUCT_THEME_NAME_INVALID`.

Product validation error codes include `PRODUCT_TITLE_INVALID`,
`PRODUCT_SLUG_INVALID`, `PRODUCT_OPERATED_BY_INVALID`,
`PRODUCT_DMC_NAME_INVALID`, `PRODUCT_DMC_LINK_INVALID`,
`PRODUCT_VISIBILITY_INVALID`, `PRODUCT_CODE_INVALID`, `PRODUCT_TYPE_INVALID`,
`PRODUCT_DESTINATION_INVALID`, `PRODUCT_PRIMARY_DESTINATION_REQUIRED`,
`PRODUCT_PRIMARY_DESTINATION_INVALID`, `PRODUCT_AGE_RANGE_INVALID`,
`PRODUCT_GROUP_SIZE_INVALID`, `PRODUCT_EVENT_ACTIVITY_INVALID`,
`PRODUCT_AUDIENCE_INVALID`, `PRODUCT_THEME_INVALID`,
`PRODUCT_ACTIVITY_RATING_INVALID`, `PRODUCT_ACTIVITY_CATEGORY_INVALID`,
`PRODUCT_PACKAGES_REQUIRED`, `PRODUCT_PACKAGES_INVALID`,
`PRODUCT_PACKAGE_TIER_INVALID`, `PRODUCT_PACKAGE_TIER_DUPLICATE`,
`PRODUCT_PACKAGE_NAME_INVALID`, `PRODUCT_ITINERARY_REQUIRED`,
`PRODUCT_ITINERARY_INVALID`, `PRODUCT_ITINERARY_START_END_TYPE_INVALID`,
`PRODUCT_ITINERARY_DAYS_INVALID`, `PRODUCT_ITINERARY_DAYS_REQUIRED`,
`PRODUCT_ITINERARY_ITEM_INVALID`, `PRODUCT_ITINERARY_DAY_INVALID`,
`PRODUCT_ITINERARY_DAY_TITLE_INVALID`,
`PRODUCT_ITINERARY_DAY_ORDER_INVALID`, `PRODUCT_ITINERARY_STRUCTURE_INVALID`,
`PRODUCT_ITINERARY_OVERNIGHT_INVALID`, `PRODUCT_ITINERARY_DESCRIPTION_INVALID`,
`PRODUCT_ITINERARY_TIER_INVALID`, `PRODUCT_ITINERARY_STAY_INVALID`,
`PRODUCT_ITINERARY_ACTIVITY_INVALID`, `PRODUCT_ITINERARY_TRANSFER_INVALID`,
`PRODUCT_ITINERARY_NOTE_INVALID`, `PRODUCT_ITINERARY_MEAL_INVALID`,
`PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID`, `PRODUCT_INCLUSION_INVALID`,
`PRODUCT_EXCLUSION_INVALID`, `PRODUCT_FAQ_INVALID`, `PRODUCT_MEDIA_INVALID`,
`PRODUCT_MEDIA_ITEMS_REQUIRED`, `PRODUCT_MEDIA_COVER_REQUIRED`,
`PRODUCT_MEDIA_COVER_INVALID`, `PRODUCT_MEDIA_ITEM_INVALID`,
`PRODUCT_MEDIA_VIDEO_COVER_INVALID`, `PRODUCT_DETAILS_INCOMPLETE`,
`PRODUCT_INCLUSIONS_REQUIRED`, `PRODUCT_EXCLUSIONS_REQUIRED`,
`PRODUCT_FAQ_REQUIRED`, and `PRODUCT_LIFECYCLE_INVALID`.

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
