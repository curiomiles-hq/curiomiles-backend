# ADR-0015: Optional draft package tiers and selected-tier authoring

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-031](../business-rules.md), [BR-032](../business-rules.md), [BR-033](../business-rules.md), [BR-035](../business-rules.md), [ADR-0008](0008-product-package-tiers.md), [ADR-0011](0011-product-inclusion-exclusion-faq.md), [ADR-0014](0014-product-publishing-checks.md)

## Context

Step 2 previously blocked Next/Save when no package tier was selected, so a
user drafting a product could not move forward and return to packages later.
Step 3 (Itinerary) and Step 4 (Inclusion / Exclusion / FAQ) also always showed
all three canonical tier tabs even when only Budget or a subset of tiers was
selected, requiring or exposing tier editors for packages the product does not
offer.

## Decision

1. Allow draft products to save an empty `packages` list (`POST`/`PATCH
`/products`and`PUT /products/:id/packages`). Step 2's Save/Next no longer
requires a tier selection; selected tiers still require valid display names
and are stored in canonical order. Publishing continues to require at least
one tier via the publishing checklist (`PRODUCT_PACKAGES_REQUIRED`).
2. Step 3 Itinerary and Step 4 Inclusion / Exclusion / FAQ derive tabs from the
   product's saved `packages` (canonical order, website display names). Only
   selected tiers are editable; hidden tiers are not shown. Copy day / Copy all
   days controls in Itinerary are limited to the selected tiers. When no tiers
   are selected, both steps show a prompt to add at least one tier on Step 2
   while shared day fields and draft navigation remain usable.
3. Publishing checks count inclusions/exclusions/FAQs only across the selected
   package tiers (shared `sameForAll` content counted once), so hidden tier
   content cannot satisfy Step 4 checks.

## Consequences

- Drafts can move freely through the stepper before package selection; publish
  remains blocked until at least one tier is selected and all checks pass.
- Users only see and author tier details for packages the product includes.
- Backend storage keeps all three canonical tier keys for compatibility;
  unselected tiers are hidden from authoring and ignored by publishing checks.

## Alternatives considered

- **Skip saving packages when nothing is selected and rely on sessionStorage.**
  Rejected because backend state and other tabs/pages would not reflect the
  draft package state; allowing empty `packages` is simpler and consistent.
- **Keep all three tabs visible but disable unselected tiers.** Rejected
  because the user specifically wants to add details only for the selected
  tiers; hiding them reduces clutter and confusion.
- **Reject itinerary/content for unselected tiers in the domain.** Rejected
  because existing data and `sameForAll` mirroring rely on canonical all-tier
  storage; hiding and selected-tier publishing counts are sufficient.
