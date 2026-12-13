# Security

Security model for internal-tools access. The website user system is separate and
will be designed later; internal staff accounts live in `internal_users`, while
the existing user API uses `app_users`.

## Authentication

- **Endpoint:** `POST /api/v1/internal/auth/login` with `{ email, password }`.
- **Token:** JWT, HS256, signed by `JoseTokenService` with `JWT_SECRET`.
- **Subject:** internal user id (`sub`); no roles or permissions are embedded, so
  access changes take effect immediately on the next request.
- **Expiry:** `JWT_EXPIRES_IN` (default `8h`). There is no refresh-token flow yet;
  clients re-authenticate when the token expires.
- **Header:** `Authorization: Bearer <token>` on every protected request.
- **Revocation:** tokens are stateless. Deactivating a user blocks further access
  because the auth middleware reloads the user and requires `status = active`.
  Rotating `JWT_SECRET` invalidates every issued token.

Passwords are hashed with Node's scrypt adapter (`scrypt$<salt>$<key>`), are
8–128 characters, and are never returned by any endpoint. Admins can reset a
password; users can change their own with the current password.

### Google SSO

- **Endpoint:** `POST /api/v1/internal/auth/google` with `{ idToken }` (public).
- **Flow:** the internal frontend obtains a Google ID token from Google Identity
  Services and sends it to the backend. The backend verifies signature, issuer,
  audience (`GOOGLE_CLIENT_ID`), and expiry with `google-auth-library`.
- **Domain restriction:** `email_verified` must be true and both the email domain
  and (when present) the Google `hd` hosted-domain claim must equal
  `GOOGLE_ALLOWED_DOMAIN` (default `curiomiles.com`).
- **Provisioning:** existing active internal users sign in and have their Google
  `sub` linked on first use. The configured `GOOGLE_ADMIN_EMAIL` (default
  `pratiyush@curiomiles.com`) is auto-provisioned as `SUPER_ADMIN` if it does not
  exist and the default roles are seeded. Every other unprovisioned email is
  refused (`403 SSO_ACCOUNT_NOT_PROVISIONED`) until an admin creates the internal
  user.
- **Account linking:** a Google subject is stored as `googleId` (unique partial
  index, never exposed in DTOs); a different Google identity for the same email
  is rejected (`403 GOOGLE_ACCOUNT_MISMATCH`).
- **Not configured:** if `GOOGLE_CLIENT_ID` is empty, the endpoint returns
  `503 SSO_NOT_CONFIGURED`.
- **Fallback:** password login remains available for provisioned users.

Google Cloud setup: create a **Web application** OAuth client, add the internal
frontend origin(s) to authorized JavaScript origins, and set
`GOOGLE_CLIENT_ID`. No client secret is needed for the ID-token flow.

## Authorization model

A role owns a set of permission codes. A group owns roles. An internal user can
have direct roles and groups.

```
effective permissions =
  permissions of direct active roles
  ∪ permissions of roles in active groups
```

Inactive roles and groups never grant access. The `SUPER_ADMIN` system role owns
the wildcard permission `*`, which satisfies every check.

### Permission catalog

| Permission                     | Grants                                           |
| ------------------------------ | ------------------------------------------------ |
| `internal.users.read`          | List and read internal users                     |
| `internal.users.manage`        | Create/update users, reset passwords, deactivate |
| `internal.departments.read`    | Read departments                                 |
| `internal.departments.manage`  | Create/update/deactivate departments             |
| `internal.designations.read`   | Read designations                                |
| `internal.designations.manage` | Create/update/deactivate designations            |
| `internal.roles.read`          | Read roles and the permission catalog            |
| `internal.roles.manage`        | Create/update/deactivate roles                   |
| `internal.groups.read`         | Read groups                                      |
| `internal.groups.manage`       | Create/update/deactivate groups                  |
| `internal.crm.read`            | Read fresh leads and opportunities               |
| `internal.crm.manage`          | Create opportunities and update CRM records      |
| `internal.trips.read`          | Read trip catalogue products                     |
| `internal.trips.manage`        | Create and update trip catalogue products        |
| `internal.services.read`       | Read service inventory records                   |
| `internal.services.manage`     | Create and update service inventory records      |

### Guarded routes

Every `/api/v1/internal/*` route except `auth/login` requires a valid token.
Each route additionally checks one permission; a failed check returns
`403 ACCESS_DENIED`. See [API reference](api.md#internal-tools-access).

### Safety rules

- The `SUPER_ADMIN` role is a system role: it cannot be created, updated,
  deactivated, or assigned through the API. Only `seed:internal-admin` grants it.
- Groups cannot contain system roles.
- A user cannot deactivate or suspend their own account.
- Internal user emails and all department/designation/role/group codes are
  unique.
- Inactive users cannot log in or use an existing token.

## Bootstrap and lockout recovery

Seed roles and the first super admin:

```bash
INTERNAL_ADMIN_NAME="Super Admin" \
INTERNAL_ADMIN_EMAIL="pratiyush@curiomiles.com" \
INTERNAL_ADMIN_PASSWORD="a-long-password" \
npm run seed:internal-admin
```

The command is idempotent: it upserts `SUPER_ADMIN`, `INTERNAL_ADMIN`, `MANAGER`,
and `VIEWER`, and creates the admin if missing. Existing accounts are reactivated
and granted `SUPER_ADMIN` without resetting the password. This is also the
lockout-recovery path: rerun it with the bootstrap email.

## Configuration and secrets

| Variable                | Required | Notes                                      |
| ----------------------- | -------- | ------------------------------------------ |
| `JWT_SECRET`            | yes      | ≥ 32 characters; never commit              |
| `JWT_EXPIRES_IN`        | no       | Default `8h`; any jose-compatible duration |
| `GOOGLE_CLIENT_ID`      | no       | Empty disables Google SSO (503)            |
| `GOOGLE_ALLOWED_DOMAIN` | no       | Default `curiomiles.com`                   |
| `GOOGLE_ADMIN_EMAIL`    | no       | Default `pratiyush@curiomiles.com`         |

Secrets live only in `.env`/the deployment secret store. `.env` is gitignored;
`.env.example` contains placeholders only. Use HTTPS and a private network for
internal tools where possible.

## Known gaps / next hardening steps

- No refresh tokens or server-side session list; expiry is the only token bound.
- No login rate limiting or account lockout after repeated failures.
- No audit log for permission or role changes.
- No last-super-admin guard; bootstrap seeding is the recovery mechanism.
- No privilege-escalation guard on role assignment: `internal.users.manage` and
  `internal.roles.manage` are trusted admin permissions and should be granted
  carefully.
- No MFA.
- Google SSO uses the ID-token flow only; there is no server-side OAuth redirect
  or Google refresh-token storage.
- Only the configured admin email auto-provisions via Google; other staff must be
  created by an admin first. Admin auto-provisioning requires the default roles
  to be seeded.
- Public website/reference endpoints remain unauthenticated by design,
  including custom region/currency/city writes. Apply authentication and
  authorization guards before exposing write endpoints publicly.
- `POST /api/v1/crm/leads` is an unauthenticated public intake endpoint by
  design. It needs rate limiting, payload-size controls, bot/abuse protection,
  and monitoring before production traffic is enabled.
- Internal CRM reads require `internal.crm.read`; lead edits, assignment,
  activity threads, notes, bookings, and opportunity creation require
  `internal.crm.manage`.
- `helmet` and CORS are enabled, but production origins must be configured
  explicitly via `CORS_ORIGIN`.
