# ADR-0004: Internal RBAC with JWT and role/group permissions

- **Status:** Accepted
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [Security](../security.md), [API reference](../api.md), [Business rules](../business-rules.md)

## Context

Internal tools need staff accounts with organization metadata (department,
designation) and role-based access. The website user system is a separate future
workstream. The existing `app_users` collection serves the public user API and
must not be mixed with staff identities. The backend needs a way to authenticate
staff, authorize management actions, and avoid editing access policy in code for
every team change.

The data model must support:

- departments and designations, each with a stable code;
- roles holding permission codes;
- groups bundling roles for easier assignment;
- users with direct roles and groups;
- immediate revocation and least-privilege reads.

## Decision

1. **Separate internal identities.** Staff accounts live in `internal_users`;
   `app_users` remains the website user collection. Organization data lives in
   `departments`, `designations`, `internal_roles`, and `internal_groups`.
2. **JWT authentication.** `POST /internal/auth/login` verifies an email/password
   (scrypt) and issues an HS256 JWT signed with `JWT_SECRET`. The token carries
   only the user id; protected requests reload the user, active status, roles,
   and groups so access changes apply immediately. Tokens expire after
   `JWT_EXPIRES_IN` (default 8h).
3. **Permission catalog in code, assignments in data.** The 10
   `internal.*` permission codes are a typed domain catalog. Roles store codes and
   are validated against it. The catalog is exposed at `GET /internal/permissions`.
4. **Roles + groups.** A role owns permissions; a group owns roles. Effective
   permissions are the union of direct active roles and roles from active groups.
   Group roles are not permissions in their own right.
5. **System super admin.** Seeded `SUPER_ADMIN` holds `*`, is immutable through
   the API, and cannot be assigned to users or groups through the API. Bootstrap
   and lockout recovery use `npm run seed:internal-admin`.
6. **Route guards.** Every internal route except login requires a Bearer token and
   one explicit permission. `AuthenticationError` → 401 and `ForbiddenError` → 403
   in the centralized error handler.
7. **Soft deactivation.** Users, departments, designations, roles, and groups use
   `active/inactive` (users also `suspended`) rather than hard deletes. Inactive
   records cannot be assigned; inactive roles/groups grant nothing; inactive
   users cannot log in.
8. **Safety rules.** Users cannot deactivate themselves; system roles cannot be
   modified; codes and internal emails are unique.

## Consequences

**Positive**

- Website and internal identities stay decoupled.
- Access policy is managed through data (roles/groups) without redeploying.
- Permission changes and deactivations take effect immediately despite stateless
  tokens.
- One explicit permission per route makes the surface auditable from the route
  table.
- Departments/designations provide an organization directory for internal tools.

**Negative / costs**

- Every authenticated request performs user/role/group lookups; acceptable for
  the internal team size, but caching may be needed later.
- No refresh tokens, MFA, audit log, or rate limiting yet; see
  [Security](../security.md#known-gaps--next-hardening-steps).
- A single wildcard role simplifies bootstrap but must be protected by seeder-only
  assignment.
- No last-super-admin guard; recovery relies on the idempotent bootstrap script.

**Follow-ups**

- Add audit logging for access changes and login failures.
- Add rate limiting and account lockout.
- Consider refresh tokens or short-lived tokens with a refresh flow.
- Split permissions further as internal tools multiply.

## Alternatives considered

- **Reuse `app_users` for staff:** couples website identity with internal access
  and exposes website accounts to staff-management operations.
- **Roles only, no groups:** simpler, but assigning the same role bundle to many
  users becomes repetitive as internal tools grow.
- **Groups with direct permissions:** more flexible but makes effective access
  harder to reason about; roles remain the single permission unit.
- **Server sessions instead of JWT:** easier revocation but requires a session
  store and does not fit the stateless API shape chosen for the service.
- **Embed permissions in the token:** fewer lookups, but role changes and
  deactivations would not apply until token expiry.
