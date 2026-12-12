# Architecture Decision Records

ADRs capture significant, hard-to-reverse technical decisions: the context, the
choice, and its consequences. They are historical records, not living docs.

## Rules

- File name: `NNNN-short-kebab-title.md`, zero-padded and sequential.
- Status: `Proposed`, `Accepted`, `Superseded by ADR-NNNN`, or `Deprecated`.
- Accepted ADRs are immutable. Change course by writing a new ADR that
  supersedes the old one and updating the old ADR's status.
- An ADR is warranted when a decision affects layering, dependencies, data
  storage, public contracts, security, or operations in a way that would be
  costly to reverse.

## Template

```markdown
# ADR-NNNN: Title

- **Status:** Proposed | Accepted | Superseded by ADR-NNNN | Deprecated
- **Date:** YYYY-MM-DD
- **Deciders:** names/roles
- **Related:** links to rules, docs, PRs

## Context

What problem or force requires a decision? Include constraints.

## Decision

What we chose, stated in the active voice.

## Consequences

Positive, negative, and follow-up consequences.

## Alternatives considered

What else was considered and why it was rejected.
```

## Index

| ADR                                         | Title                                               | Status                 |
| ------------------------------------------- | --------------------------------------------------- | ---------------------- |
| [0001](0001-clean-architecture-layering.md) | Clean Architecture layering                         | Accepted               |
| [0002](0002-read-only-reference-data.md)    | Read-only reference data with app-owned custom data | Superseded by ADR-0006 |
| [0003](0003-nearby-cities-haversine.md)     | Nearby cities via bounding box + Haversine          | Accepted               |
| [0004](0004-internal-rbac.md)               | Internal RBAC with JWT and role/group permissions   | Accepted               |
| [0005](0005-google-sso-id-token.md)         | Google SSO via ID-token verification                | Accepted               |
| [0006](0006-cities-as-destinations.md)      | Cities as destinations; retire destinations         | Accepted               |
