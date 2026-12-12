# ADR-0005: Google SSO via ID-token verification

- **Status:** Accepted
- **Date:** 2026-12-12
- **Deciders:** Curiomiles engineering
- **Related:** [Security](../security.md), [API reference](../api.md), [ADR-0004](0004-internal-rbac.md)

## Context

Internal staff should sign in with their `@curiomiles.com` Google Workspace
accounts instead of relying only on passwords. The existing internal IAM issues
its own JWT after password login. The admin account is
`pratiyush@curiomiles.com`. We need a flow that works with an internal SPA, keeps
the backend as the source of authorization, and does not grant access to Google
accounts outside the company domain.

## Decision

1. **ID-token flow.** The internal frontend uses Google Identity Services to get
   an ID token (credential) and posts it to `POST /internal/auth/google`.
   The backend verifies signature, issuer, audience (`GOOGLE_CLIENT_ID`), and
   expiry with `google-auth-library`. No Google client secret or redirect
   callback is needed.
2. **Domain and verification gate.** The verified email must be marked
   `email_verified`; the email domain and, when present, the Google `hd` claim must
   equal `GOOGLE_ALLOWED_DOMAIN` (default `curiomiles.com`).
3. **Provisioning policy.** Existing active internal users are signed in and have
   their Google `sub` linked on first use. If no user exists, only
   `GOOGLE_ADMIN_EMAIL` (default `pratiyush@curiomiles.com`) is auto-provisioned,
   as `SUPER_ADMIN`, provided the default roles are seeded. All other
   `@curiomiles.com` users must be provisioned by an admin first.
4. **Account linking.** Store `googleId` on `internal_users` with a unique partial
   index. A different Google identity for an already linked email is rejected.
   The raw subject is never returned by the API (`googleLinked` boolean only).
5. **Same session token.** Google login issues the existing internal JWT, so all
   permission middleware and RBAC behavior is unchanged. Password login remains a
   fallback.
6. **Configuration.** `GOOGLE_CLIENT_ID` empty disables SSO with
   `503 SSO_NOT_CONFIGURED`; the application still starts.

## Consequences

**Positive**

- Staff use company Google accounts; no separate password to manage.
- Domain enforcement and verified-email checks prevent consumer accounts.
- No Google client secret to store or rotate for this flow.
- RBAC, token expiry, and revocation behavior stay identical to password login.
- Existing users can be linked without migration; the admin can bootstrap via
  Google once roles are seeded.

**Negative / costs**

- The frontend must integrate Google Identity Services and pass the credential.
- The flow does not support a pure server-side redirect/callback UX.
- Only the configured admin email auto-provisions; staff need an admin to create
  their internal user before first login.
- Google token verification depends on Google's public keys/network availability
  at login time.
- Auto-provisioned admin accounts have an unguessable generated password hash;
  password login is not usable until a password is reset/seeded.

**Follow-ups**

- Add a server-side OAuth redirect option if a non-JS client needs it.
- Consider an allowlist/config toggle for auto-provisioning non-admin domain
  users with a default role.
- Add audit logging for SSO account linking and auto-provisioning.

## Alternatives considered

- **Server-side OAuth redirect with client secret:** works without frontend JS,
  but introduces callback/session/token-handoff complexity and another secret.
- **Google sign-in only for the admin email:** simplest, but blocks the rest of
  the team; the chosen policy keeps domain-wide SSO while requiring provisioning.
- **Auto-provision every domain account as Viewer:** convenient, but gives all
  Workspace accounts access without an admin decision. Provisioning remains
  explicit for non-admin users.
- **Password-only internal login:** no domain SSO; rejected by this requirement.
