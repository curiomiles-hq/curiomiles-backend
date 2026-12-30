# Curiomiles Backend

Backend for Curiomiles, built with Clean Architecture on Express 5 and MongoDB.
The base scaffold provides configuration, logging, database connection, error
handling, tests, and server/Vercel entrypoints. Feature modules are the
**Supply Catalogue — Stays** (`/api/v1/supply/stays`), **Transport**
(`/api/v1/supply/transports`), **Activities** (`/api/v1/supply/activities`),
**Supply Options** (`/api/v1/supply/options`), and **Users** (`/api/v1/users`)
APIs.

## Tech stack

- Node.js ≥ 24, TypeScript (ESM), Express 5
- MongoDB via Mongoose 9
- Zod for validation, pino for structured logging
- Vitest + Supertest for tests
- ESLint (architecture boundaries + types), Prettier, Husky + lint-staged

## Architecture

```
request → route/controller (presentation)
        → use case (application)
        → entity / repository port (domain)
        → Mongoose adapter (infrastructure)
        → MongoDB
```

The dependency rule is enforced by ESLint `import/no-restricted-paths` zones in
`eslint.config.js`:

- `domain` depends on nothing
- `application` depends on `domain`
- `infrastructure` and `presentation` depend inward on `domain`/`application`
- `main` is the composition root and may depend on everything

See [`docs/architecture.md`](docs/architecture.md) for details.

## Project structure

```
src/
├── domain/
│   ├── entities/stay.entity.ts            # Stay invariants + validation
│   ├── entities/supply-option.entity.ts   # Supply option masters (all categories)
│   ├── entities/transport.entity.ts       # Transport invariants + validation
│   ├── entities/activity.entity.ts        # Activity invariants + validation
│   ├── entities/user.entity.ts            # User invariants + validation
│   ├── entities/department.entity.ts      # Department master record
│   ├── entities/designation.entity.ts     # Designation master record
│   ├── entities/permission-rule.entity.ts # Permission keys + target types
│   ├── entities/{geo-place,country,destination,destination-category,import-job,audit-log}.entity.ts
│   ├── services/geo-text.ts
│   ├── repositories/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.repository.ts
│   ├── repositories/{geo,destination,destination-category,import-job,audit-log}.repository.ts
│   └── errors/domain.error.ts
├── application/
│   ├── constants/permission-catalog.ts
│   ├── dtos/{stay,supply-option,transport,activity,user,access,ref}.dto.ts
│   ├── mappers/{stay,supply-option,transport,activity,user,access}.mapper.ts
│   ├── services/{supply-option,user-reference}-validator.ts
│   ├── services/effective-permissions.ts
│   ├── ports/{token-service,google-identity-verifier}.port.ts
│   ├── use-cases/auth/{login-with-google,get-current-session,verify-access-token}.use-case.ts
│   ├── use-cases/stays/{list,create,update}-stay.use-case.ts
│   ├── use-cases/stays/{list-stay-options,create-amenity}.use-case.ts
│   ├── use-cases/transports/{list,create,update}-transport.use-case.ts
│   ├── use-cases/activities/{list,create,update}-activity.use-case.ts
│   ├── use-cases/supply-options/{list,create,update,delete}-supply-option.use-case.ts
│   ├── use-cases/users/{list,create,update}-user.use-case.ts
│   ├── use-cases/departments/{list,create,update,delete}-department.use-case.ts
│   ├── use-cases/designations/{list,create,update,delete}-designation.use-case.ts
│   ├── use-cases/permissions/{get-permission-settings,set-permission-rule,get-user-permissions}.use-case.ts
│   ├── use-cases/auth/check-permission.use-case.ts
│   ├── use-cases/geo/{geo-search,geo-details}.use-cases.ts
│   ├── use-cases/destinations/destination.use-cases.ts
│   ├── use-cases/destination-categories/destination-category.use-cases.ts
│   ├── use-cases/geo-imports/geo-import.use-cases.ts
│   ├── ports/geo-import.port.ts
│   └── errors/application.error.ts
├── infrastructure/
│   ├── auth/{google-auth-library-identity-verifier,jose-token-service}.ts
│   ├── config/env.ts
│   ├── logging/logger.ts
│   └── database/mongoose/
│       ├── connection.ts
│       ├── object-id.ts
│       ├── models/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.model.ts
│       ├── mappers/{stay,supply-option,transport,activity,user,department,designation,permission-rule}.mapper.ts
│       └── repositories/mongoose-{stay,supply-option,transport,activity,user,department,designation,permission-rule}.repository.ts
├── presentation/http/
│   ├── controllers/{auth,stay,transport,activity,supply-option,user,department,designation,permission}.controller.ts
│   ├── schemas/{auth,stay,transport,activity,supply-option,user,access}.schemas.ts
│   ├── routes/{api,stay,transport,activity,supply-option,user,department,designation,permission}.routes.ts
│   └── middlewares/{auth,error-handler,not-found}.middleware.ts
├── main/
│   ├── container.ts   # dependency wiring
│   ├── app.ts         # Express app factory (used by tests too)
│   ├── server.ts      # bootstrap + graceful shutdown
│   ├── supply-option-seed.ts              # standard option masters (all categories)
│   ├── access-seed.ts                     # default departments/designations
│   ├── seed-stays-sample.ts               # sample options + stays
│   ├── seed-transports-sample.ts          # sample transports
│   ├── seed-activities-sample.ts          # sample activities
│   ├── seed-users-sample.ts               # sample masters/users + pratiyush admin
│   ├── migrate-stays-to-option-ids.ts     # legacy stay names → option ids
│   ├── migrate-transports-to-option-ids.ts
│   ├── migrate-activities-to-option-ids.ts
│   ├── migrate-users-to-entity-ids.ts     # legacy user department/designation → ids
│   └── migrate-ids-to-mongodb-ids.ts      # legacy custom ids → MongoDB ObjectId _id
└── server.ts          # Vercel serverless entrypoint (default-exports the app)

tests/
├── unit/              # entity + config unit tests
└── integration/       # HTTP tests against the app + in-memory MongoDB

docs/                  # living documentation (see docs/README.md)
```

## Getting started

Requirements: Node.js ≥ 24, npm, and MongoDB on `localhost:27017` — either an
existing local server or Docker.

```bash
npm install
cp .env.example .env        # adjust if needed
npm run db:up               # optional: start MongoDB with Docker
npm run seed:stays-sample         # seed 12 sample stays
npm run seed:transports-sample    # seed 6 sample transports
npm run seed:activities-sample    # seed sample activities
npm run seed:users-sample         # seed sample users + pratiyush admin
npm run seed:destination-categories # seed destination taxonomy
# if upgrading an existing database that used legacy custom ids:
# npm run migrate:mongodb-ids
# import India GeoNames data (requires GEONAMES_DATA_DIR, default ../../../destination-service):
npm run geo:import -- --country IN
npm run dev
```

The service listens on `PORT` (default `4000`). `/health` is public; all other
API routes require `Authorization: Bearer <accessToken>` from Google SSO:

```bash
curl http://localhost:4000/health
curl -X POST http://localhost:4000/api/v1/auth/google \
  -H "Content-Type: application/json" -d '{"idToken":"<google-id-token>"}'
```

## Environment variables

See `.env.example`. Variables are validated at startup by
`src/infrastructure/config/env.ts`.

| Variable                | Required    | Default                        | Notes                                                    |
| ----------------------- | ----------- | ------------------------------ | -------------------------------------------------------- |
| `NODE_ENV`              | no          | `development`                  | `development` enables pretty logs                        |
| `PORT`                  | no          | `4000`                         |                                                          |
| `MONGODB_URL`           | yes         | —                              | Connection URL without the database name                 |
| `MONGODB_DB_NAME`       | yes         | —                              | Database name                                            |
| `CORS_ORIGIN`           | no          | `*`                            | Comma-separated origin list                              |
| `LOG_LEVEL`             | no          | `info`                         | pino level                                               |
| `JWT_SECRET`            | prod        | dev placeholder                | HS256 signing secret; production rejects the placeholder |
| `JWT_EXPIRES_IN`        | no          | `8h`                           | Access token lifetime                                    |
| `GOOGLE_CLIENT_ID`      | yes for SSO | `''`                           | Google OAuth Web client ID; empty disables login         |
| `GOOGLE_ALLOWED_DOMAIN` | no          | `curiomiles.com`               | Allowed Google email/hosted domain                       |
| `GOOGLE_ADMIN_EMAIL`    | no          | `''`                           | Reserved admin email                                     |
| `GEONAMES_DATA_DIR`     | no          | `../../../destination-service` | GeoNames source directory for importer                   |

## Scripts

| Script                                | Purpose                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                         | Start with tsx watch                                                     |
| `npm run build`                       | Compile to `dist/`                                                       |
| `npm start`                           | Run the compiled server                                                  |
| `npm run typecheck`                   | Type-check without emitting                                              |
| `npm run lint` / `lint:fix`           | ESLint                                                                   |
| `npm run format` / `format:check`     | Prettier                                                                 |
| `npm test`                            | All Vitest tests                                                         |
| `npm run test:unit`                   | Unit tests                                                               |
| `npm run test:integration`            | Integration tests                                                        |
| `npm run test:watch`                  | Vitest watch mode                                                        |
| `npm run test:coverage`               | Coverage report                                                          |
| `npm run db:up` / `db:down`           | Start/stop MongoDB via Docker Compose                                    |
| `npm run seed:stays-sample`           | Seed option masters + sample stays                                       |
| `npm run seed:transports-sample`      | Seed sample transports                                                   |
| `npm run seed:activities-sample`      | Seed sample activities                                                   |
| `npm run seed:users-sample`           | Seed sample users                                                        |
| `npm run migrate:stays-options`       | Migrate legacy stays to option ids                                       |
| `npm run migrate:transports-options`  | Migrate legacy transports to option ids                                  |
| `npm run migrate:activities-options`  | Migrate legacy activities to option ids                                  |
| `npm run migrate:users-access`        | Migrate legacy users to department/designation ids                       |
| `npm run migrate:mongodb-ids`         | Convert legacy custom ids to MongoDB `_id` defaults                      |
| `npm run geo:import -- --country IN`  | Stream/import GeoNames country data (supports `--dry-run`, `--data-dir`) |
| `npm run seed:destination-categories` | Seed default destination categories                                      |

## API

Base path: `/api/v1`. All routes except `POST /auth/google` require
`Authorization: Bearer <accessToken>` (`401 AUTHENTICATION_REQUIRED` /
`INVALID_TOKEN`). Documents use MongoDB's default `_id` ObjectId as the sole
primary identifier; responses expose it as `id` (24-character hex string), and
request/reference ids use the same ObjectId string.

- `GET /health` → `200` with `{ status, service, timestamp, uptime }`.
- `POST /auth/google` → public Google SSO login with `{ idToken }`; returns
  `{ accessToken, tokenType, expiresIn, user, permissions }`. Only onboarded
  `@curiomiles.com` users can sign in; `npm run seed:users-sample` onboards
  `pratiyush@curiomiles.com` (Management / Founder with all permissions).
- `GET /auth/me` → current user profile and effective permissions.
- `GET /supply/options` → all option groups (`stayTypes`, `hotelCategories`,
  `roomOptions`, `amenities`, `transportKinds`, `transportDrivenBy`,
  `activityCategories`).
- `POST /supply/options` → create an option in a category (`201`).
- `PATCH /supply/options/:id` → rename an option (`200`, `404
SUPPLY_OPTION_NOT_FOUND`, `409 SUPPLY_OPTION_NAME_TAKEN`).
- `DELETE /supply/options/:id` → delete an unused option (`200`, `409
SUPPLY_OPTION_IN_USE` when referenced).
- `GET /supply/stays/options` → option masters (`types`, `hotelCategories`,
  `roomOptions`, `amenities`) for stay forms and filters.
- `POST /supply/stays/amenities` → create (or reuse) a custom amenity in
  `supply_options`.
- `GET /supply/stays` → paginated stay list with filters (`page`, `limit`, `q`,
  `destination`, `location`, `typeId`, `hotelCategoryId`, `starRating`,
  `status`, `roomOptionIds`, `amenityIds`) and `meta` including destination and
  location `facets`. Stay responses resolve option ids to `{ id, name }`.
- `POST /supply/stays` → create a stay with option ids and optional attached `destinationId`/`locationId` (`201`).
- `PATCH /supply/stays/:id` → update a stay (`200`, `404 STAY_NOT_FOUND`).
- `GET /supply/transports` → paginated transport list with filters (`page`,
  `limit`, `q`, `kindId`, `drivenById`). Responses resolve option ids to
  `{ id, name }`.
- `POST /supply/transports` → create a transport with option ids (`201`).
- `PATCH /supply/transports/:id` → update a transport (`200`,
  `404 TRANSPORT_NOT_FOUND`).
- `GET /supply/activities` → paginated activity list with filters (`page`,
  `limit`, `q`, `destination`, `categoryId`, `durationMinutes`) and destination
  `facets`. Durations are stored in minutes (`240` Half Day, `480` Full Day) and
  the category resolves to `{ id, name }`.
- `POST /supply/activities` → create an activity with a category option id and
  optional attached `destinationId`/`startLocationId`/`endLocationId` (`201`).
- `PATCH /supply/activities/:id` → update an activity (`200`,
  `404 ACTIVITY_NOT_FOUND`).
- `GET /users` → paginated user list with filters (`page`, `limit`, `q`,
  `departmentId`, `designationId`); department/designation resolve to
  `{ id, name }`.
- `POST /users` → onboard a user with `departmentId`/`designationId` (`201`;
  duplicate email → `409 USER_EMAIL_TAKEN`).
- `PATCH /users/:id` → update a user (`200`, `404 USER_NOT_FOUND`).
- `GET/POST /access/departments`, `PATCH/DELETE /access/departments/:id` →
  manage departments.
- `GET/POST /access/designations`, `PATCH/DELETE /access/designations/:id` →
  manage designations.
- `GET /access/permissions` → permission catalog + department/designation rules.
- `PUT /access/permissions` → upsert rule `{ targetType, targetId, permissions }`.
- `GET /access/users/:userId/permissions` → effective permission keys (union of
  department and designation rules) used by the frontend UI gating.
- Destination module:
  - `GET /geo/search`, `/geo/search/suggestions`, `/geo/search/nearby` →
    search, autocomplete, nearby geo places.
  - `GET /geo/places`, `/geo/places/:id`, `/places/:id/{children,ancestors,relations,names}`
    → raw/internal geographical records, detail, hierarchy, names.
  - `GET /geo/countries`, `/geo/countries/:id`, `/countries/:id/administrative-areas`,
    `/geo/administrative-areas/:id/children`, `/geo/feature-classes`, `/geo/feature-codes`.
  - `GET /destinations/overview` → live destination stats + recent activity/imports.
  - `GET/POST /destinations`, `GET /destinations/search`, `GET/PATCH /destinations/:id`,
    `POST /destinations/:id/{submit-review,verify,publish,archive}`.
  - `GET/POST /destination-categories`, `PATCH /destination-categories/:id`.
  - `POST /admin/geo/imports/validate`, `POST/GET /admin/geo/imports`,
    `GET /admin/geo/imports/:id`, `POST /admin/geo/imports/:id/retry`.
  - All destination routes enforce backend RBAC permissions (see
    `docs/api.md` / `docs/business-rules.md`); map uses Leaflet + OSM in the
    frontend with no API key required.
- Media gallery (`media.manage` permission):
  - `GET /media/config` → `{ directUpload, maxImageUploadMb, maxVideoUploadMb }`;
    `GET /media/tags?q=` → existing tag suggestions with usage counts.
  - `GET/POST /media/folders`, `PATCH/DELETE /media/folders/:id` → manage
    folders; responses include `assetCount`.
  - `GET /media/assets` (`folderId`, `q`, `mediaType` `image|video`, `source`,
    `destinationId`, `tag`, `page`, `limit`) → paginated images and videos with
    title, alt text, destination, tags, source, dimensions/aspect ratio, and video duration.
  - `POST /media/folders/:folderId/assets` (multipart `file`, `title`, optional
    `alt`, `destinationId`, `tags`, `source`) → local-storage upload path.
  - `POST /media/uploads/presign` + `POST /media/uploads/complete` → presigned
    direct S3 upload path used when S3 storage is configured; supports large
    videos and returns the S3 link `url`.
  - `DELETE /media/assets/:id` → deletes the stored object and metadata.
- Product catalogue (`product.manage` permission):
  - `GET /products` — paginated search/filter list (`page`, `limit`, `q`,
    `lifecycle`, `visibility`, `operatedBy`, `productType`, `departureMode`,
    `destinationId`, `audienceId`, `themeId`); responses resolve destinations,
    event activity, audiences, themes, and activity ratings.
  - `GET/POST /products`, `GET/PATCH /products/:id`,
    `PUT /products/:id/packages`, `PUT /products/:id/itinerary`,
    `PUT /products/:id/inclusion-exclusion-faq`, `PUT /products/:id/media`,
    `GET /products/:id/publishing-checks`, `POST /products/:id/save-draft`,
    `POST /products/:id/publish` — create/update product details, save package
    tiers (canonical Budget/Standard/Premium + website display names; drafts may
    save zero tiers, at least one required to publish), save the shared day-wise itinerary (per-tier stays,
    transfers, activities, notes, meals), save inclusions/exclusions/special
    notes/FAQs with shared-per-package toggles, save desktop/mobile product
    media with single image, image carousel, or single video covers, keep Draft
    vs Published lifecycle server-managed, return publishing checks, save
    drafts explicitly, and publish drafts only after all publishing checks pass.
  - `GET/POST /products/audiences`, `GET/POST /products/themes` — manage the
    separate “Who it's for” and Product Theme option collections (seeded with
    Solo/Friends/Family/Couple and the seven default themes).
  - Product details cover operated-by (In-House/Partner/DMC with DMC name/link),
    visibility, product code, product type deriving Fixed Dates vs On Request
    departure mode, multi-destinations with mandatory primary, start/end
    points, age/group ranges, women-only toggle, optional event activity,
    audiences/themes, meta title/description, a “Vibe of this Product” heading
    with a Title input defaulting to “Is this trip for me?” (`vibeTitle`), and
    activity category 1–5 star ratings from Supply Options.
  - The frontend **Product** sidebar tab shows the product list with search,
    filters, publish/edit actions, and **Add a Product** which opens the
    stepper (Step 1: Product Details + Search & Sharing; Step 2: Packages with
    Budget/Standard/Premium tier selection and website display names; Step 3:
    Itinerary with shared start/end pattern, day-wise details, and per-tier
    stays, transfers, activities, notes, and meals; Step 4: Inclusion /
    Exclusion / FAQ with tier tabs, shared toggles, reorderable entries,
    special notes, and FAQs; Step 5: Media with separate Desktop/Mobile image
    lists, Media Gallery selection with upload, reorder, and
    single image / carousel / single video covers; Step 6: Publish with grouped
    Publishing Checks, Save Draft, and Publish actions).
- Unknown routes → `404` `ROUTE_NOT_FOUND`.
- Invalid payloads → `400 VALIDATION_ERROR`.

See [`docs/api.md`](docs/api.md) for request/response shapes.

## Deployment (Vercel)

The API deploys as a single Vercel Function. Vercel detects Express from
`src/server.ts` (entrypoint names `server`, `app`, or `index` at the repo root
or in `src/`, with a direct `express` import) and invokes the default-exported
app. `vercel.json` pins the Express preset. `src/server.ts` lazily caches one
MongoDB connection per warm function instance and waits for it before `/api/v1`
requests.

1. Import the repository and keep **Build Command** / **Output Directory**
   empty.
2. Set `MONGODB_URL`, `MONGODB_DB_NAME`, and `CORS_ORIGIN` in Project Settings →
   Environment Variables.
3. Allow Vercel's egress in MongoDB Atlas Network Access.
4. Configure media storage on S3: set `MEDIA_STORAGE_DRIVER=s3` (or leave it
   unset with `AWS_S3_BUCKET` set), `AWS_REGION`, `AWS_S3_BUCKET`,
   `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`, plus optional
   `AWS_S3_PUBLIC_BASE_URL` (CDN), `AWS_S3_ENDPOINT`,
   `AWS_S3_FORCE_PATH_STYLE`, `MEDIA_MAX_UPLOAD_MB` (images, default 15),
   `MEDIA_MAX_VIDEO_UPLOAD_MB` (videos, default 200), and
   `MEDIA_UPLOAD_URL_EXPIRES_IN_SECONDS` (default 900). The bucket/CDN must
   allow public reads for `website-database-store/*` objects so returned links load
   (keep `media/*` readable for legacy objects uploaded before the key-prefix
   change), and the IAM user needs `s3:PutObject` and `s3:DeleteObject` on
   `arn:aws:s3:::<bucket>/website-database-store/*` (and legacy `media/*`). Add a bucket CORS rule allowing `PUT` from
   the internal frontend origin(s) with `AllowedHeaders: ["Content-Type"]`, for
   example: `[{"AllowedOrigins":["https://<frontend-domain>","http://localhost:5173"],"AllowedMethods":["PUT"],"AllowedHeaders":["Content-Type"],"MaxAgeSeconds":3600}]`.
5. When S3 is configured, the frontend uploads images and videos directly to S3
   with presigned `PUT` URLs, so Vercel's 4.5 MB request body limit does not
   apply to media uploads; `POST /media/uploads/complete` verifies the uploaded
   object's leading bytes and size. Local development without AWS variables
   uses the backend multipart endpoint and local disk under `.media/`, served
   from `/api/v1/media/files`.
6. Grant `media.manage` and `product.manage` to the relevant departments/designations in Access
   Control → Permissions (or re-run `npm run seed:users-sample` locally to give
   the Founder designation every permission key).
7. Redeploy after env changes.

`src/main/server.ts` remains the long-running entry for local development and
container hosting.

## Adding a feature

1. Add domain entities/value objects/repository ports in `src/domain/`.
2. Add use cases and DTOs/mappers in `src/application/`.
3. Add Mongoose models/repositories or other adapters in `src/infrastructure/`.
4. Add controllers/schemas/routes in `src/presentation/http/`.
5. Wire adapters and use cases in `src/main/container.ts` and mount routes in
   `src/main/app.ts`.
6. Add unit/integration tests and update the documents in [`docs/`](docs/README.md).

## Documentation

- [Architecture](docs/architecture.md) — layers, module map, entry points
- [Business rules](docs/business-rules.md) — numbered rules and error codes
- [Code logic](docs/code-logic.md) — module-by-module behavior
- [API reference](docs/api.md) — endpoints and error shapes
- [Decisions (ADRs)](docs/decisions/README.md) — architecture decisions

The project skill
[`.claude/skills/curiomiles-docs/SKILL.md`](.claude/skills/curiomiles-docs/SKILL.md)
and [`CLAUDE.md`](CLAUDE.md) require these documents to be updated with every
coding change.
