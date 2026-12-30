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

| ADR                                                                 | Title                                                        | Status                                                                |
| ------------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
| [0001](0001-clean-architecture-layering.md)                         | Clean Architecture layering                                  | Accepted                                                              |
| [0002](0002-mongodb-objectid-primary-ids.md)                        | MongoDB ObjectId as the sole primary identifier              | Accepted                                                              |
| [0003](0003-destination-geo-master-import.md)                       | Destination geo master, streaming import, and backend RBAC   | Accepted                                                              |
| [0004](0004-media-gallery-s3-storage.md)                            | Media gallery storage on S3 with backend-proxied uploads     | Superseded by [0005](0005-media-videos-metadata-direct-s3-uploads.md) |
| [0005](0005-media-videos-metadata-direct-s3-uploads.md)             | Media videos, metadata, and direct S3 uploads                | Accepted                                                              |
| [0006](0006-media-s3-key-prefix.md)                                 | Prefix media S3 objects under `website-database-store/`      | Accepted                                                              |
| [0007](0007-product-catalogue.md)                                   | Product catalogue, option collections, and stepper shell     | Accepted                                                              |
| [0008](0008-product-package-tiers.md)                               | Canonical product package tiers + website labels             | Accepted                                                              |
| [0009](0009-product-itinerary.md)                                   | Shared day-wise itinerary with per-tier content              | Accepted                                                              |
| [0010](0010-product-stepper-draft-persistence.md)                   | Product stepper autosave and local draft persistence         | Accepted                                                              |
| [0011](0011-product-inclusion-exclusion-faq.md)                     | Product inclusion, exclusion, special notes, and FAQ model   | Accepted                                                              |
| [0012](0012-product-media-covers.md)                                | Product media with separate desktop/mobile images and covers | Accepted                                                              |
| [0013](0013-product-media-picker-upload.md)                         | Use Media Gallery picker upload for product media            | Accepted                                                              |
| [0014](0014-product-publishing-checks.md)                           | Product publishing checks, Save Draft, and Publish step      | Accepted                                                              |
| [0015](0015-draft-package-selection-and-selected-tier-authoring.md) | Optional draft package tiers and selected-tier authoring     | Accepted                                                              |
