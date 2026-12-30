# ADR-0011: Product inclusion, exclusion, special notes, and FAQ model

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-033](../business-rules.md), [BR-031](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [ADR-0008](0008-product-package-tiers.md), [ADR-0010](0010-product-stepper-draft-persistence.md), [api.md](../api.md)

## Context

The fourth stepper step collects inclusions, exclusions, special notes, and FAQs
for a product. Some content is shared across all package tiers while some is
specific to Budget, Standard, or Premium; inclusions and exclusions are ordered
lists accompanied by any number of heading + summary special notes, and FAQs are
ordered question + answer pairs. The screen must allow independent tier editing,
switching a shared toggle on or off, reordering entries, and persisting work
with the same autosave/draft experience as Steps 1–3.

## Decision

1. Embed a nullable `inclusionExclusionFaq` object on `Product` with three
   sections: `inclusions` and `exclusions` (`{ sameForAll, tiers: { budget,
standard, premium } }`, each tier holding `{ items: string[], specialNotes:
{ heading, summary }[] }`) and `faqs` (`{ sameForAll, tiers: { budget,
standard, premium } }`, each tier holding `{ question, answer }[]`).
   Canonical tier keys stay `budget`/`standard`/`premium` even when website
   display names differ.
2. Store per-tier content for every tier and a `sameForAll` boolean per section
   (default `false`). When `sameForAll` is `true`, the domain mirrors the
   canonical `budget` tier's content to `standard` and `premium` during
   normalization, so stored documents never carry inconsistent shared tiers.
   The frontend keeps all three tiers in sync while the toggle is on and copies
   the active (or first non-empty) tier's content into all tiers when the toggle
   is switched on; switching it off leaves the content independently editable
   per tier.
3. Enforce limits and required text in the domain entity
   (`normalizeProductInclusionExclusionFaq`): up to 50 inclusions/exclusions per
   tier (1–300 trimmed chars), up to 20 special notes per tier (heading 1–160,
   summary 1–1000), and up to 50 FAQs per tier (question 1–300, answer 1–2000).
   Stable codes are `PRODUCT_INCLUSION_EXCLUSION_FAQ_INVALID`,
   `PRODUCT_INCLUSION_INVALID`, `PRODUCT_EXCLUSION_INVALID`, and
   `PRODUCT_FAQ_INVALID`; HTTP request shape errors continue to return
   `VALIDATION_ERROR`.
4. Expose `PUT /api/v1/products/:id/inclusion-exclusion-faq` guarded by
   `product.manage`, allow optional `inclusionExclusionFaq` on product
   create/update (PATCH preserves existing content when omitted), keep drafts
   nullable, and write audit log `product.inclusion_exclusion_faq_updated`.
   Publishing is not gated on Step 4 content yet.
5. Build Stepper Step 4 (`/products/:id/inclusion-exclusion-faq`) with package
   tier tabs, shared toggles, add/edit/reorder/remove controls for inclusion and
   exclusion entries, special notes, and FAQs, and reuse the ADR-0010
   autosave/queue/sessionStorage draft pattern with the draft key step
   `inclusion-exclusion-faq`.

## Consequences

- Step 4 content lives in the same product document and transaction-free update
  flow as packages and itinerary; no separate collections or joins are needed.
- Shared content is explicit (`sameForAll`) and deterministic on the server;
  toggling it off preserves identical content in every tier for divergence.
- Reordering is preserved end-to-end as array order per tier.
- Step 4 is optional for publishing until a future rule requires it; clients
  should not assume it exists on older products (`null`).
- The entity and Mongoose schemas must stay aligned when new section fields are
  added.

## Alternatives considered

- **Separate collections per section or per tier.** Rejected because the content
  is always read/written with the product and matches the embedded package and
  itinerary pattern.
- **Store only one shared copy when `sameForAll` is true.** Rejected because
  toggling off needs independent per-tier content; mirroring into each tier keeps
  read shapes uniform and simple.
- **Use arbitrary package display-name keys as tier keys.** Rejected; display
  names are editable website labels and can collide or change, while canonical
  tier keys remain stable (ADR-0008).
- **Require Step 4 before publishing.** Rejected for now to avoid blocking
  existing draft workflows; can be added as a publish guard later.
