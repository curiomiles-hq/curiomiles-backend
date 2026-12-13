# API Reference

Base URL: `/api/v1`

All request and response bodies are JSON. Errors use the envelope in
[Business rules](business-rules.md#error-codes) and on this page.

## Data ownership

| Collection                                             | Owner             | Writable through the API                              |
| ------------------------------------------------------ | ----------------- | ----------------------------------------------------- |
| `regions`, `countries`, `currencies`, `cities`         | Reference dataset | **No** — read-only                                    |
| `custom_regions`, `custom_currencies`, `custom_cities` | This application  | Yes (`POST`; custom cities also `PATCH`/`DELETE`)     |
| `crm_fresh_leads`                                      | This application  | Public intake `POST`; internal read                   |
| `crm_opportunities`                                    | This application  | Internal create/read                                  |
| `app_users`                                            | This application  | Website users (existing user API; website auth later) |
| `internal_users`                                       | This application  | Internal staff accounts (JWT-protected)               |
| `departments`, `designations`                          | This application  | Internal organization directory                       |
| `internal_roles`, `internal_groups`                    | This application  | RBAC policy                                           |

Reference documents are merged with app-owned custom documents in list/detail
responses. Every reference/custom record includes `"source": "reference"` or
`"source": "custom"`. The pre-existing unrelated `users` collection in the Atlas
database is never read or written; app accounts live in `app_users`.

There is no separate `destinations` collection. A destination is a city record;
the internal destination catalogue lists reference and custom cities together.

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

### `PATCH /cities/:id`

Updates a custom city. Any subset of `name`, `country`, `lat`, `lng`, `admin1`,
and `admin2` may be sent; at least one field is required. If either coordinate is
provided, both must be provided. Changing the country re-resolves the city's
region and subregion from that country.

```json
{ "name": "New Town", "country": "IN", "admin1": "Maharashtra" }
```

Reference cities are immutable: patching one returns
`403 REFERENCE_CITY_READ_ONLY`. Unknown ids return `404 CITY_NOT_FOUND`.

### `DELETE /cities/:id`

Permanently deletes a custom city and returns `204 No Content`. Reference cities
return `403 REFERENCE_CITY_READ_ONLY`; unknown ids return `404 CITY_NOT_FOUND`.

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

## CRM

### `POST /crm/leads` (public intake)

Accepts a lead from any external source. No Bearer token is required on this
endpoint.

```json
{
  "leadData": {
    "leadInfo": {
      "name": "Aarav Mehta",
      "phoneNumber": "+91 98765 43210",
      "destination": "Maldives",
      "email": "aarav.mehta@example.com"
    },
    "leadSource": {
      "leadSourceUrl": "https://curiomiles.com/honeymoon/maldives",
      "leadSourcePosition": "Hero enquiry form"
    },
    "leadUtmSource": {
      "utmSource": "google",
      "utmMedium": "cpc",
      "utmCampaign": "honeymoon-maldives-2027",
      "utmTerm": "maldives honeymoon package",
      "utmId": "utm_8f21",
      "ad": "Maldives Honeymoon",
      "adId": "ad_4012",
      "adName": "Overwater Villa Escape",
      "campaignId": "cmp_7710",
      "campaignName": "Maldives Honeymoon 2027",
      "campaignType": "search"
    }
  }
}
```

- `leadInfo.name` is required; other fields are optional and normalized to empty
  strings when omitted.
- `leadData` is required. `leadSource` and `leadUtmSource` may be omitted.
- The server generates a UUID `id` and stores the same value as the Mongo `_id`.
- `autoLeadCreationTime` defaults to the server time when omitted; a supplied
  ISO-8601 value is normalized and stored.
- The response is `201 { data: { id, leadInfo, leadSource, leadUtmSource,
status: "fresh", createdAt, updatedAt } }`.
- Data is written to `crm_fresh_leads`.

### Internal CRM endpoints

| Method | Path                                 | Permission            |
| ------ | ------------------------------------ | --------------------- |
| GET    | `/internal/crm/leads`                | `internal.crm.read`   |
| GET    | `/internal/crm/leads/utm-options`    | `internal.crm.read`   |
| GET    | `/internal/crm/sales-performance`    | `internal.crm.read`   |
| GET    | `/internal/crm/leads/:id`            | `internal.crm.read`   |
| PATCH  | `/internal/crm/leads/:id`            | `internal.crm.manage` |
| POST   | `/internal/crm/leads/:id/activities` | `internal.crm.manage` |
| POST   | `/internal/crm/leads/:id/notes`      | `internal.crm.manage` |
| POST   | `/internal/crm/leads/:id/bookings`   | `internal.crm.manage` |
| GET    | `/internal/crm/assignees`            | `internal.crm.read`   |
| GET    | `/internal/crm/opportunities`        | `internal.crm.read`   |
| POST   | `/internal/crm/opportunities`        | `internal.crm.manage` |

`GET /internal/crm/leads` supports these optional query parameters:

| Parameter       | Behavior                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `q`             | Case-insensitive substring search across UUID, name, phone, email, destination, auto-creation time, source URL/position, every UTM/ad/campaign field, assignee name/email, and sales requirements. |
| `from`, `to`    | ISO-8601 date-time bounds on `createdAt`, inclusive. An invalid range (`from` after `to`) returns `400 VALIDATION_ERROR`.                                                                          |
| `status`        | One of `fresh`, `follow_up`, `lost`, `won`, `unassigned`.                                                                                                                                          |
| `isHot`         | `true` or `false`.                                                                                                                                                                                 |
| `assignedTo`    | Internal user id, or `unassigned` for leads with no assignee.                                                                                                                                      |
| UTM fields      | Exact-value filters: `utmSource`, `utmMedium`, `utmCampaign`, `utmTerm`, `utmId`, `ad`, `adId`, `adName`, `campaignId`, `campaignName`, `campaignType`.                                            |
| `page`, `limit` | Standard pagination (`page` ≥ 1, `limit` 1–100, default 20).                                                                                                                                       |

Filters combine with AND; `q` matches any of its covered fields. The response
remains newest-first. The paginated envelope is `{ data, meta }`. Each lead
includes `status`, `isHot`, `assignedTo`, `salesProfile`, `activities`, `notes`,
`bookings`, and a computed `age` object.

`GET /internal/crm/leads/utm-options` returns the distinct non-empty values
currently stored in `crm_fresh_leads`, keyed by every UTM field:

```json
{
  "data": {
    "utmSource": ["google", "instagram"],
    "utmMedium": ["cpc", "social"],
    "utmCampaign": ["bali-retargeting", "honeymoon-maldives-2027"],
    "utmTerm": ["maldives honeymoon package"],
    "utmId": [],
    "ad": [],
    "adId": [],
    "adName": ["Bali Jungle & Beach Reel"],
    "campaignId": [],
    "campaignName": [],
    "campaignType": ["search", "social"]
  }
}
```

Values are sorted per field and feed the Fresh Leads UTM dropdowns.

`GET /internal/crm/sales-performance` returns the all-time Sales Performance
Dashboard read model. Conversion rate is `wonLeads / totalLeads × 100`, rounded
to one decimal. Revenue is the sum of all trip and service booking amounts; a
missing booking amount contributes zero. Destination contribution groups by the
booking destination, and salesperson performance merges assigned/won lead counts
with booking counts and revenue credited to the booking author.

```json
{
  "data": {
    "totals": {
      "totalLeads": 10,
      "assignedLeads": 8,
      "wonLeads": 4,
      "conversionRate": 40,
      "totalBookings": 6,
      "totalRevenue": 1275000
    },
    "destinations": [
      { "destination": "Maldives", "bookings": 2, "revenue": 520000 },
      { "destination": "Bali", "bookings": 1, "revenue": 275000 }
    ],
    "salespeople": [
      {
        "userId": "<internal-user-id>",
        "name": "Priya Sharma",
        "assignedLeads": 4,
        "wonLeads": 2,
        "conversionRate": 50,
        "bookings": 3,
        "revenue": 760000
      }
    ]
  }
}
```

A booking with no destination is grouped under `Unspecified`.

Lead statuses are `fresh`, `follow_up`, `lost`, `won`, and `unassigned`.
Automatic aging uses `age.stage` and `age.label`:

| Age            | Stage   | Label               |
| -------------- | ------- | ------------------- |
| Under 24 hours | `fresh` | `0–24h`             |
| 1–3 days       | `warm`  | `Warm · 1–3 days`   |
| 3–7 days       | `aging` | `Aging · 3–7 days`  |
| 7–14 days      | `stale` | `Stale · 7–14 days` |
| 14+ days       | `cold`  | `Cold · 14+ days`   |

Update lead information, status, hot flag, assignment, or sales profile:

```json
{
  "leadInfo": { "destination": "Bali", "phoneNumber": "+91 99999 88888" },
  "leadSource": { "leadSourcePosition": "Partner referral" },
  "leadUtmSource": { "utmCampaign": "bali-anniversary" },
  "status": "follow_up",
  "isHot": true,
  "assignedToId": "<internal-user-id>",
  "salesProfile": {
    "budget": 400000,
    "travelDate": "2027-03-10",
    "travellers": 2,
    "requirements": "Anniversary trip, overwater villa."
  }
}
```

- At least one field is required.
- `assignedToId` must reference an active internal user; send `null` to unassign.
- Status must be one of the five values above.
- Replacing source/UTM fields is optional and merges with existing values.

Log an activity/follow-up:

```json
{
  "channel": "call",
  "summary": "Called the customer and confirmed the travel window.",
  "occurredAt": "2026-12-13T09:30:00.000Z"
}
```

Channels: `call`, `email`, `whatsapp`, `meeting`, `other`. `occurredAt` defaults
to server time. Each activity is attributed to the authenticated internal user.

Add a note:

```json
{ "text": "Customer wants a surprise anniversary setup." }
```

Create a booking:

```json
{
  "kind": "trip",
  "tripId": "<trip product id>",
  "title": "Maldives Anniversary Trip",
  "destination": "Maldives",
  "travellers": 2,
  "startDate": "2027-03-10",
  "endDate": "2027-03-16",
  "notes": "Overwater villa with airport transfers.",
  "primaryTraveller": {
    "name": "Aarav Mehta",
    "email": "aarav.mehta@example.com",
    "mobileCountryCode": "+91",
    "mobileNumber": "9876543210",
    "whatsappNumber": "9876543210"
  },
  "pricing": {
    "lineId": "<batch costing line id>",
    "label": "Double sharing",
    "costToUs": 5000,
    "baseCost": 7000,
    "slashedCost": 8000,
    "cost": 6500
  },
  "discountPerPerson": 500,
  "addOns": [
    {
      "id": "addon-1",
      "service": "visa",
      "travellers": 2,
      "costToUsPerPerson": 1000,
      "sellingAmountPerPerson": 1500,
      "discountPerPerson": 100,
      "notes": "Visa support"
    }
  ],
  "deductibles": [
    {
      "id": "deductible-1",
      "service": "base_package",
      "travellers": 2,
      "sellingPricePerPerson": 2000,
      "costToUsPerPerson": 1500,
      "notes": "Package adjustment"
    }
  ]
}
```

`kind` is `trip` or `service`. Service bookings may include `serviceType` and
`serviceDate`; trip bookings use `travellers`, `startDate`, and `endDate`.
`tripId` is optional for trip bookings; when supplied, the id must exist in the
trip catalogue (`400 BOOKING_TRIP_NOT_FOUND` otherwise), and the server
snapshots the trip title and code onto the booking.

Trip booking extras:

- `primaryTraveller` stores name, email, country code, mobile, and WhatsApp.
- `pricing` snapshots the chosen batch costing option and its CostToUs,
  BaseCost, SlashedCost, and Cost values.
- `discountPerPerson` is an optional non-negative seller discount.
- `addOns` is capped at 20; service is `single_room_sharing`,
  `double_room_sharing`, `visa`, `travel_insurance`, `early_check_in`, or
  `other`.
- `deductibles` is capped at 20; service is `base_package`.
- Add-on and deductible ids must be present and unique within the booking.

`GET /internal/crm/assignees` returns active internal users as
`{ data: [{ id, name, email }] }` for the assignment dropdown.

Create an opportunity:

```json
{
  "leadId": "<lead-uuid>",
  "name": "Maldives Honeymoon",
  "contactName": "Aarav Mehta",
  "email": "aarav.mehta@example.com",
  "phoneNumber": "+91 98765 43210",
  "destination": "Maldives",
  "estimatedValue": 450000,
  "stage": "qualified",
  "notes": "Six nights, overwater villa."
}
```

Stages: `new`, `qualified`, `proposal`, `won`, `lost`. When `leadId` is supplied,
the lead must exist and have an assigned salesperson
(`400 LEAD_NOT_ASSIGNED` otherwise). The server generates an opportunity UUID and
stores records in `crm_opportunities`.

### Trip catalogue endpoints

| Method | Path                  | Permission              |
| ------ | --------------------- | ----------------------- |
| GET    | `/internal/trips`     | `internal.trips.read`   |
| GET    | `/internal/trips/:id` | `internal.trips.read`   |
| POST   | `/internal/trips`     | `internal.trips.manage` |
| PATCH  | `/internal/trips/:id` | `internal.trips.manage` |

`GET /internal/trips` supports `q` (title, slug, trip code, destination name,
country), `lifecycle`, `visibility`, `page`, and `limit`. Results are ordered by
most recently updated.

Create the first-step product draft. `title` and `slug` are required; later-step
data may be omitted while saving a draft:

```json
{
  "title": "Paris & Lyon Signature Journey",
  "slug": "paris-lyon-signature-journey",
  "operatedBy": "in_house",
  "summary": "A curated France journey.",
  "description": "Seven days across Paris and Lyon.",
  "visibility": "public",
  "lifecycle": "draft",
  "publishVersion": "1.0",
  "content": {
    "time": 1730000000000,
    "version": "2.31.7",
    "blocks": [
      { "id": "block-1", "type": "header", "data": { "text": "Trip highlights", "level": 2 } },
      {
        "id": "block-2",
        "type": "paragraph",
        "data": { "text": "A slow journey through France." }
      },
      {
        "id": "block-3",
        "type": "checklist",
        "data": { "items": [{ "text": "Seine dinner cruise", "checked": false }] }
      }
    ]
  }
}
```

The server generates the UUID returned as `productId`. `operatedBy` is
`in_house` or `partner`; `visibility` is `public` or `internal`; `lifecycle` is
`draft`, `in_review`, or `published`. `content` stores the Notion-style
Editor.js output from the Content Block editor: up to 200 blocks with unique ids,
a `type`, and an object `data`, capped at 500,000 serialized characters. Send an
empty `blocks` array to clear it.

Save trip setup with destinations chosen from the DMS city catalogue:

```json
{
  "tripCode": "TRIP-FR-2027-01",
  "tripType": "community",
  "departureMode": "fixed_dates",
  "destinations": [{ "cityId": "<city-id>", "isPrimary": true }, { "cityId": "<city-id>" }],
  "startDestinationId": "<city-id>",
  "endDestinationId": "<city-id>",
  "startPoint": "Delhi Airport",
  "endPoint": "Lyon city centre"
}
```

- `tripType` is `community` or `customised`; `departureMode` is `fixed_dates` or
  `on_request`.
- At most one destination may be primary. Start/end destinations must be among
  the selected destinations.
- The server resolves each city and snapshots its name, country, and region.
- Trip codes are unique when present; slugs are unique.

Save the itinerary:

```json
{
  "itineraryMode": "starts_with_overnight_journey",
  "durationDays": 3,
  "itinerary": [
    { "kind": "start", "dayNumber": null, "title": "Overnight departure" },
    {
      "kind": "day",
      "dayNumber": 1,
      "title": "Arrive in Paris",
      "overnightIn": "Paris",
      "components": [
        {
          "type": "stay",
          "serviceId": "<stay inventory id>",
          "name": "Paris Riverside Hotel"
        },
        {
          "type": "transfer",
          "fromDestinationId": "<city-id>",
          "toDestinationId": "<city-id>",
          "travelTimeMinutes": 240,
          "mode": "roadways"
        },
        {
          "type": "activity",
          "serviceId": "<activity inventory id>",
          "name": "Versailles Skip-the-Line Tour"
        },
        {
          "type": "meal",
          "meals": ["breakfast", "lunch", "dinner"],
          "title": "Seine dinner cruise"
        }
      ]
    },
    { "kind": "day", "dayNumber": 2, "title": "Versailles excursion", "overnightIn": "Paris" },
    { "kind": "day", "dayNumber": 3, "title": "Lyon", "overnightIn": "Lyon" }
  ]
}
```

Itinerary modes are `starts_on_day_1`, `starts_with_overnight_journey`, and
`ends_with_overnight_journey`. Day kinds are `start`, `day`, and `end`; regular
days need a positive `dayNumber`. Day inputs may include server-generated ids on
later saves. Each returned day includes a computed `label` such as `Day 1`,
`Start Day`, or `End Day`, plus its ordered `components`.

Day components are ordered by array position; the first item renders first in
the day. Component types are `stay`, `transfer`, `activity`, and `meal`:

| Type       | Fields                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `stay`     | `name` (required), optional Service Inventory `serviceId`                                                      |
| `transfer` | `fromDestinationId` and `toDestinationId` (distinct trip destinations), `travelTimeMinutes` (1–10,080), `mode` |
| `activity` | `name` (required), optional Service Inventory `serviceId`                                                      |
| `meal`     | `meals` (non-empty list of `breakfast`, `lunch`, `dinner`), optional `title`                                   |

Transfer modes are `roadways`, `waterways`, and `airways`. Each day allows up to
30 components; component ids are generated when omitted and must be unique
within the day.

Inclusions and exclusions are string arrays:

```json
{
  "inclusions": ["Accommodation", "Daily breakfast"],
  "exclusions": ["Visa fees", "Travel insurance"]
}
```

Save media, vibe, reviews, trip captain, and FAQ content:

```json
{
  "heroMedia": {
    "desktopImageUrl": "https://cdn.curiomiles.com/trips/paris-desktop.jpg",
    "desktopImageAlt": "Paris skyline",
    "mobileImageUrl": "https://cdn.curiomiles.com/trips/paris-mobile.jpg",
    "mobileImageAlt": "Paris street"
  },
  "vibeMeter": {
    "rating": 5,
    "description": "For travellers who love art, food, and slow city days.",
    "fomo": {
      "womenTravellersInterested": true,
      "seatsLeft": 10,
      "peopleInterested": 24,
      "almostBooked": true
    }
  },
  "reviews": [
    {
      "reviewerName": "Ananya Rao",
      "rating": 5,
      "title": "Beautifully paced",
      "comment": "The Paris and Lyon handover was seamless."
    }
  ],
  "tripCaptain": {
    "name": "Rahul Nair",
    "phone": "+91 90000 12345",
    "email": "rahul.nair@curiomiles.com"
  },
  "faqs": [
    {
      "question": "Is airport pickup included?",
      "answer": "Yes, arrival and departure transfers are included."
    }
  ]
}
```

- Hero image URLs must be http(s) when supplied. The Media Library picker is not
  connected yet; direct URLs are accepted for now.
- Vibe rating is 0–5, with 0 representing an unrated draft. FOMO counts are
  optional whole numbers.
- Reviews are manually seeded until the Review Management Service is available;
  each review is rated 1–5.
- The trip captain is optionally attached manually until the Trip Captain service
  is available.
- FAQ items require both a question and answer.

Publishing is a normal update with `"lifecycle": "published"`; saving a draft
uses `"lifecycle": "draft"`. Attachments for stays, transfers, activities, and
meals remain reserved for the next trip-build iteration.

### Service inventory endpoints

| Method | Path                                       | Permission                 |
| ------ | ------------------------------------------ | -------------------------- |
| GET    | `/internal/service-inventory`              | `internal.services.read`   |
| GET    | `/internal/service-inventory/destinations` | `internal.services.read`   |
| GET    | `/internal/service-inventory/:id`          | `internal.services.read`   |
| POST   | `/internal/service-inventory`              | `internal.services.manage` |
| PATCH  | `/internal/service-inventory/:id`          | `internal.services.manage` |

`GET /internal/service-inventory` supports `q` (name, supplier, destination,
and type-specific values), `type` (`stay`, `vehicle`, `activity`),
`status` (`active`, `inactive`), `destinationId` (a city id returned by the
destinations endpoint), type-specific `propertyType` / `vehicleType` /
`activityCategory`, `media` (`with_media` or `without_media`), `page`, and
`limit`.

`GET /internal/service-inventory/destinations` returns the distinct destination
snapshots used by inventory records as `{ cityId, name, countryName }`, sorted
by name, for use in destination filter dropdowns.

Onboard a stay:

```json
{
  "type": "stay",
  "name": "Ocean Pearl Maldives Resort",
  "supplierName": "Ocean Pearl Hospitality",
  "destination": { "cityId": "<DMS city id>" },
  "description": "Overwater villas with house reef access.",
  "status": "active",
  "stayDetails": {
    "propertyType": "resort",
    "starRating": 5,
    "checkInTime": "14:00",
    "checkOutTime": "12:00",
    "amenities": ["House reef", "Spa", "Speedboat transfer"],
    "meals": ["breakfast", "dinner"],
    "images": [
      "https://cdn.curiomiles.com/stays/ocean-pearl-1.jpg",
      "https://cdn.curiomiles.com/stays/ocean-pearl-2.jpg"
    ]
  }
}
```

Onboard a vehicle:

```json
{
  "type": "vehicle",
  "name": "Himalayan Bike Rental",
  "supplierName": "Himalaya Fleet",
  "destination": { "cityId": "<DMS city id>" },
  "description": "Royal Enfield bikes for mountain day rides.",
  "status": "active",
  "vehicleDetails": {
    "vehicleType": "bike",
    "model": "Royal Enfield Himalayan",
    "seatCapacity": 2,
    "driverIncluded": false,
    "airConditioned": false,
    "images": ["https://cdn.curiomiles.com/vehicles/himalayan-1.jpg"]
  }
}
```

Onboard an activity:

```json
{
  "type": "activity",
  "name": "Versailles Skip-the-Line Tour",
  "supplierName": "Paris Experience Co.",
  "destination": { "cityId": "<DMS city id>" },
  "description": "Guided tour with priority entry.",
  "status": "active",
  "activityDetails": {
    "category": "culture",
    "durationHours": 3,
    "difficulty": "easy",
    "minParticipants": 1,
    "maxParticipants": 15,
    "inclusions": ["Entry ticket", "Guide"],
    "images": ["https://cdn.curiomiles.com/activities/versailles-tour-1.jpg"]
  }
}
```

The server requires and resolves the DMS city, then snapshots its name, country,
and region. A `PATCH` cannot clear the destination. The matching type-specific
details object is required:

| Type       | Required details object | Key fields                                                                     |
| ---------- | ----------------------- | ------------------------------------------------------------------------------ |
| `stay`     | `stayDetails`           | `propertyType`, `starRating`, check-in/out, amenities, meals, picture URLs     |
| `vehicle`  | `vehicleDetails`        | `vehicleType`, model, seat capacity, driver/AC flags, picture URLs             |
| `activity` | `activityDetails`       | `category`, duration, difficulty, participant limits, inclusions, picture URLs |

Vehicle types are `car`, `suv`, `van`, `coach`, `bus`, `bike`, and `other`.
Service inventory does not store a base price, currency, or rate unit. Stay
meals are `breakfast`, `lunch`, and/or `dinner`; stays, vehicles, and activities
each accept up to 20 picture URLs, each an http(s) URL of at most 2,000
characters. `PATCH` accepts partial common fields and a replacement details
object; the inventory type is immutable.

### Departures and costing endpoints

| Method | Path                                                   | Permission              |
| ------ | ------------------------------------------------------ | ----------------------- |
| GET    | `/internal/trips/:tripId/costing`                      | `internal.trips.read`   |
| PUT    | `/internal/trips/:tripId/costing`                      | `internal.trips.manage` |
| GET    | `/internal/trips/:tripId/departures`                   | `internal.trips.read`   |
| POST   | `/internal/trips/:tripId/departures`                   | `internal.trips.manage` |
| POST   | `/internal/trips/:tripId/departures/replicate-costing` | `internal.trips.manage` |
| PATCH  | `/internal/trips/:tripId/departures/:batchId`          | `internal.trips.manage` |
| DELETE | `/internal/trips/:tripId/departures/:batchId`          | `internal.trips.manage` |

Set the general costing (replaces all lines):

```json
{
  "lines": [
    {
      "id": "line-accommodation",
      "category": "accommodation",
      "sharing": "double",
      "label": "",
      "costToUs": 5000,
      "baseCost": 7000,
      "slashedCost": 8000,
      "cost": 6500
    },
    {
      "id": "line-transport",
      "category": "transport",
      "vehicleId": "<service inventory vehicle id>",
      "label": "Airport transfer",
      "costToUs": 2000,
      "baseCost": 3000,
      "slashedCost": 3500,
      "cost": 2800
    }
  ]
}
```

- Accommodation sharing is `single`, `double`, `triple`, or `other`; `other`
  requires a label.
- A costing uses one basis: every line must be accommodation or every line must
  be transport. Mixing them returns `400 MIXED_TRIP_COSTING_CATEGORIES`.
- Transport lines must reference a Service Inventory vehicle; its name is
  snapshotted and used as the default label.
- Every line stores non-negative `costToUs`, `baseCost`, `slashedCost`, and
  `cost`; a costing has at most 50 lines.
- Missing or non-vehicle inventory ids return `400 TRIP_COSTING_VEHICLE_NOT_FOUND`.

Create a departure batch. New batches copy the current general costing lines:

```json
{ "startDate": "2026-12-12", "endDate": "2026-12-16" }
```

Dates use `YYYY-MM-DD`; the end cannot precede the start, and the same start/end
pair is unique per trip (`409 TRIP_BATCH_ALREADY_EXISTS`). To make a batch use
dynamic costing, `PATCH` it with a replacement `lines` array. To copy the current
general costing into every batch, call
`POST /internal/trips/:tripId/departures/replicate-costing`. Deleting a batch
returns `204`.

## Internal tools access

Internal staff management lives under `/api/v1/internal`. The `app_users`
collection remains the website user system; internal staff use
`internal_users`. See [Security](security.md) and
[ADR-0004](decisions/0004-internal-rbac.md).

Except for `auth/login`, every internal endpoint requires:

```http
Authorization: Bearer <accessToken>
```

### Bootstrap

Seed the default roles (`SUPER_ADMIN`, `INTERNAL_ADMIN`, `MANAGER`, `VIEWER`) and
the first super admin:

```bash
INTERNAL_ADMIN_NAME="Super Admin" \
INTERNAL_ADMIN_EMAIL="pratiyush@curiomiles.com" \
INTERNAL_ADMIN_PASSWORD="a-long-password" \
npm run seed:internal-admin
```

The command is idempotent and is also the lockout-recovery path. Existing
accounts are reactivated and granted `SUPER_ADMIN`; their password is not reset.

### Authentication

#### `POST /internal/auth/login` (public)

```json
{ "email": "pratiyush@curiomiles.com", "password": "a-long-password" }
```

```json
{
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": "8h",
    "user": { "id": "...", "email": "admin@curiomiles.com" },
    "roles": [],
    "groups": [],
    "permissions": ["*"]
  }
}
```

Invalid credentials and inactive accounts return
`401 INVALID_CREDENTIALS`.

#### `GET /internal/auth/me`

Returns the authenticated user plus effective roles, groups, and permissions.

#### `POST /internal/auth/change-password`

```json
{ "currentPassword": "old-password", "newPassword": "new-password-123" }
```

Returns `204`; wrong current passwords return `400 INVALID_CURRENT_PASSWORD`.

### Google SSO

Internal tools support Google sign-in using an ID token from Google Identity
Services. Only verified Google accounts on `GOOGLE_ALLOWED_DOMAIN` (default
`curiomiles.com`) are accepted.

Setup:

1. Create a **Web application** OAuth client in Google Cloud Console.
2. Add the internal frontend origin(s) to **Authorized JavaScript origins**.
3. Put the client ID in `GOOGLE_CLIENT_ID`. If it is empty, the endpoint returns
   `503 SSO_NOT_CONFIGURED`.
4. The frontend uses Google Identity Services to obtain the `credential` (ID
   token) and posts it to the backend.

#### `POST /internal/auth/google` (public)

```json
{ "idToken": "<google-credential>" }
```

Returns the same session shape as password login (access token, user, roles,
groups, permissions). The user object includes `googleLinked`.

Rules:

- `email_verified` must be true.
- The email domain and, when present, the Google hosted-domain claim must match
  `GOOGLE_ALLOWED_DOMAIN`.
- An existing active internal user with that email is logged in; on first Google
  login, the Google subject is linked to the account.
- If no user exists and the email equals `GOOGLE_ADMIN_EMAIL` (default
  `pratiyush@curiomiles.com`), the account is auto-provisioned with the
  `SUPER_ADMIN` role. Default roles must be seeded first.
- Any other unprovisioned email returns
  `403 SSO_ACCOUNT_NOT_PROVISIONED`; create the internal user first.
- A linked account signing in with a different Google identity returns
  `403 GOOGLE_ACCOUNT_MISMATCH`.
- Invalid credentials return `401 INVALID_GOOGLE_TOKEN`; inactive accounts return
  `401 ACCOUNT_INACTIVE`.

Password login remains available as a fallback for provisioned users.

### Permissions catalog

`GET /internal/permissions` requires `internal.roles.read` and returns the 16
assignable permission codes with descriptions.

### Roles

| Method | Path                  | Permission                                |
| ------ | --------------------- | ----------------------------------------- |
| GET    | `/internal/roles`     | `internal.roles.read`                     |
| POST   | `/internal/roles`     | `internal.roles.manage`                   |
| GET    | `/internal/roles/:id` | `internal.roles.read`                     |
| PATCH  | `/internal/roles/:id` | `internal.roles.manage`                   |
| DELETE | `/internal/roles/:id` | `internal.roles.manage` (soft deactivate) |

```json
{
  "name": "User Reader",
  "code": "USER-READER",
  "description": "Can read internal users",
  "permissions": ["internal.users.read"]
}
```

- `permissions` must be catalog codes; the wildcard `*` is rejected for
  API-created roles (`400 WILDCARD_NOT_ALLOWED`).
- `SUPER_ADMIN` is a system role: PATCH/DELETE return `403 SYSTEM_ROLE_IMMUTABLE`.
- Repeated codes are rejected with `409 ROLE_CODE_ALREADY_EXISTS`.

### Groups

| Method | Path                   | Permission                                 |
| ------ | ---------------------- | ------------------------------------------ |
| GET    | `/internal/groups`     | `internal.groups.read`                     |
| POST   | `/internal/groups`     | `internal.groups.manage`                   |
| GET    | `/internal/groups/:id` | `internal.groups.read`                     |
| PATCH  | `/internal/groups/:id` | `internal.groups.manage`                   |
| DELETE | `/internal/groups/:id` | `internal.groups.manage` (soft deactivate) |

```json
{
  "name": "User Readers",
  "code": "USER-READERS",
  "roleIds": ["<role-id>"]
}
```

Groups bundle roles; effective access is the union of direct roles and roles
from active groups. Groups cannot contain system roles
(`403 SYSTEM_ROLE_NOT_ASSIGNABLE`).

### Departments

| Method | Path                        | Permission                                      |
| ------ | --------------------------- | ----------------------------------------------- |
| GET    | `/internal/departments`     | `internal.departments.read`                     |
| POST   | `/internal/departments`     | `internal.departments.manage`                   |
| GET    | `/internal/departments/:id` | `internal.departments.read`                     |
| PATCH  | `/internal/departments/:id` | `internal.departments.manage`                   |
| DELETE | `/internal/departments/:id` | `internal.departments.manage` (soft deactivate) |

```json
{ "name": "Engineering", "code": "ENG", "description": "Product engineering" }
```

Codes are normalized to uppercase and are unique.

### Designations

Same shape, paths, and permissions as departments, using
`/internal/designations` and `internal.designations.*`. Example:

```json
{ "name": "Senior Engineer", "code": "SNR-ENG" }
```

### Internal users

| Method | Path                                 | Permission                                |
| ------ | ------------------------------------ | ----------------------------------------- |
| GET    | `/internal/users`                    | `internal.users.read`                     |
| POST   | `/internal/users`                    | `internal.users.manage`                   |
| GET    | `/internal/users/:id`                | `internal.users.read`                     |
| PATCH  | `/internal/users/:id`                | `internal.users.manage`                   |
| POST   | `/internal/users/:id/reset-password` | `internal.users.manage`                   |
| DELETE | `/internal/users/:id`                | `internal.users.manage` (soft deactivate) |

Create payload:

```json
{
  "name": "Staff User",
  "email": "staff@curiomiles.com",
  "password": "staff-password-123",
  "departmentId": "<department-id>",
  "designationId": "<designation-id>",
  "roleIds": ["<role-id>"],
  "groupIds": ["<group-id>"],
  "status": "active"
}
```

- `departmentId`, `designationId`, `roleIds`, and `groupIds` are optional.
- Assignments must reference active records; unknown ids return `404`.
- Emails are normalized and unique (`409 INTERNAL_USER_EMAIL_ALREADY_EXISTS`).
- `googleLinked` in responses indicates whether a Google identity is linked; the
  raw Google subject is never returned.
- `SUPER_ADMIN` cannot be assigned through the API
  (`403 SYSTEM_ROLE_NOT_ASSIGNABLE`).
- `PATCH` accepts partial updates; at least one field is required.
- `DELETE` soft-deactivates. Deactivation prevents login and token use.
- A user cannot deactivate or suspend their own account
  (`400 CANNOT_DEACTIVATE_SELF`).

List query: `q`, `department`, `designation`, `role`, `group`, `status`, `page`,
`limit`.

Statuses: `active`, `inactive`, `suspended`.

## Error codes

| Code                                 | HTTP | Meaning                                          |
| ------------------------------------ | ---- | ------------------------------------------------ |
| `VALIDATION_ERROR`                   | 400  | Zod payload/query/param validation failed        |
| `INVALID_LEAD_NAME`                  | 400  | Fresh lead name is empty or too long             |
| `INVALID_LEAD_EMAIL`                 | 400  | Fresh lead email is malformed                    |
| `INVALID_LEAD_TIME`                  | 400  | Fresh lead creation time is not a valid ISO date |
| `INVALID_OPPORTUNITY_NAME`           | 400  | Opportunity name is outside 2–150 characters     |
| `INVALID_OPPORTUNITY_EMAIL`          | 400  | Opportunity email is malformed                   |
| `INVALID_OPPORTUNITY_VALUE`          | 400  | Estimated value is negative or invalid           |
| `INVALID_OPPORTUNITY_STAGE`          | 400  | Unknown opportunity stage                        |
| `LEAD_NOT_FOUND`                     | 404  | CRM lead id does not exist                       |
| `LEAD_NOT_ASSIGNED`                  | 400  | Opportunity created for an unassigned lead       |
| `INVALID_ASSIGNEE`                   | 400  | Assignee is not an active internal user          |
| `INVALID_LEAD_DATE`                  | 400  | A lead date field is invalid                     |
| `INVALID_ACTIVITY_SUMMARY`           | 400  | Activity summary is empty or too long            |
| `INVALID_ACTIVITY_TIME`              | 400  | Activity time is invalid                         |
| `INVALID_ACTIVITY_CHANNEL`           | 400  | Activity channel is not allowed                  |
| `INVALID_BOOKING_TITLE`              | 400  | Booking title is outside 2–150 characters        |
| `INVALID_BOOKING_KIND`               | 400  | Booking kind is not `trip` or `service`          |
| `INVALID_NOTE`                       | 400  | Note text is empty or too long                   |
| `INVALID_COORDINATES`                | 400  | Lat/lng invalid or not provided together         |
| `INVALID_RADIUS`                     | 400  | Nearby radius outside 1–1000 km                  |
| `REGION_PARENT_REQUIRED`             | 400  | Custom subregion missing a parent                |
| `PARENT_NOT_ALLOWED`                 | 400  | Custom continent supplied a parent               |
| `INVALID_REGION_PARENT`              | 400  | Custom subregion parent is not a continent       |
| `COUNTRY_NOT_FOUND`                  | 404  | Country id does not exist                        |
| `CITY_NOT_FOUND`                     | 404  | City id does not exist                           |
| `REGION_NOT_FOUND`                   | 404  | Region/subregion id does not exist               |
| `CURRENCY_NOT_FOUND`                 | 404  | Currency code does not exist                     |
| `CURRENCY_ALREADY_EXISTS`            | 409  | Currency code exists in reference or custom data |
| `REGION_ALREADY_EXISTS`              | 409  | Generated custom region id already exists        |
| `CITY_ALREADY_EXISTS`                | 409  | Generated custom city id already exists          |
| `AUTHENTICATION_REQUIRED`            | 401  | Missing or malformed Bearer token                |
| `INVALID_CREDENTIALS`                | 401  | Wrong email/password or inactive account         |
| `INVALID_TOKEN`                      | 401  | Expired or malformed access token                |
| `ACCOUNT_INACTIVE`                   | 401  | Authenticated account is no longer active        |
| `ACCESS_DENIED`                      | 403  | Authenticated but missing the permission         |
| `REFERENCE_CITY_READ_ONLY`           | 403  | Attempt to edit or delete a reference city       |
| `CANNOT_DEACTIVATE_SELF`             | 400  | User tried to deactivate/suspend themselves      |
| `WILDCARD_NOT_ALLOWED`               | 400  | Non-system role requested `*`                    |
| `SYSTEM_ROLE_NOT_ASSIGNABLE`         | 403  | System role assigned through the API             |
| `SYSTEM_ROLE_IMMUTABLE`              | 403  | System role update/deactivation attempted        |
| `INVALID_PERMISSION`                 | 400  | Permission code is not in the catalog            |
| `INTERNAL_USER_EMAIL_ALREADY_EXISTS` | 409  | Internal user email already registered           |
| `DEPARTMENT_CODE_ALREADY_EXISTS`     | 409  | Department code already exists                   |
| `DESIGNATION_CODE_ALREADY_EXISTS`    | 409  | Designation code already exists                  |
| `ROLE_CODE_ALREADY_EXISTS`           | 409  | Role code already exists                         |
| `GROUP_CODE_ALREADY_EXISTS`          | 409  | Group code already exists                        |
| `INTERNAL_USER_NOT_FOUND`            | 404  | Internal user id does not exist                  |
| `DEPARTMENT_NOT_FOUND`               | 404  | Department id does not exist                     |
| `DESIGNATION_NOT_FOUND`              | 404  | Designation id does not exist                    |
| `ROLE_NOT_FOUND`                     | 404  | Role id does not exist                           |
| `GROUP_NOT_FOUND`                    | 404  | Group id does not exist                          |
| `SSO_NOT_CONFIGURED`                 | 503  | `GOOGLE_CLIENT_ID` is not set                    |
| `INVALID_GOOGLE_TOKEN`               | 401  | Google credential failed verification            |
| `SSO_EMAIL_NOT_VERIFIED`             | 403  | Google email is not verified                     |
| `SSO_DOMAIN_NOT_ALLOWED`             | 403  | Google account is outside the allowed domain     |
| `SSO_ACCOUNT_NOT_PROVISIONED`        | 403  | Domain account has no internal user              |
| `GOOGLE_ACCOUNT_MISMATCH`            | 403  | Google identity differs from the linked account  |
| `SSO_BOOTSTRAP_ROLES_MISSING`        | 503  | Default internal roles are not seeded            |

Domain validation also exposes `INVALID_SLUG`, `INVALID_TIMESTAMPS`,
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
