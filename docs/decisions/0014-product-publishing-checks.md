# ADR-0014: Product publishing checks, Save Draft, and the Publish step

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-035](../business-rules.md), [BR-028](../business-rules.md), [BR-031](../business-rules.md), [BR-032](../business-rules.md), [BR-033](../business-rules.md), [BR-034](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [ADR-0012](0012-product-media-covers.md), [api.md](../api.md)

## Context

Products are authored across five stepper steps and could previously be
published directly from Step 1 or the product list while only packages and
itinerary were checked server-side. The final Publish step needs a Publishing
Checks screen that shows whether all required data has been added and exposes
two actions: Save Draft and Publish.

## Decision

1. Add a domain helper `evaluateProductPublishingChecks` returning ten ordered
   checks with `key`, `label`, `step` (1–5), `passed`, and `message`:
   Product Details complete, Packages (≥1 tier), Itinerary (saved with ≥1 day),
   Inclusions (≥1), Exclusions (≥1), FAQs (≥1), Desktop Images (≥1), Mobile
   Images (≥1), Desktop Cover, and Mobile Cover. Shared `sameForAll` content is
   counted once; per-tier content is summed.
2. Enforce the same checklist inside `Product.publish` (first failed check
   determines the stable error code) so the server remains the source of truth
   and returns specific codes (`PRODUCT_DETAILS_INCOMPLETE`,
   `PRODUCT_PACKAGES_REQUIRED`, `PRODUCT_ITINERARY_REQUIRED`,
   `PRODUCT_INCLUSIONS_REQUIRED`, `PRODUCT_EXCLUSIONS_REQUIRED`,
   `PRODUCT_FAQ_REQUIRED`, `PRODUCT_MEDIA_ITEMS_REQUIRED`,
   `PRODUCT_MEDIA_COVER_REQUIRED`). Expose the checklist via
   `GET /api/v1/products/:id/publishing-checks`.
3. Add `Product.saveDraft` and `POST /api/v1/products/:id/save-draft` (audit log
   `product.draft_saved`, fails `PRODUCT_LIFECYCLE_INVALID` when already
   published) so the final screen's Save Draft action explicitly confirms a
   draft save without changing lifecycle.
4. Add Stepper Step 6 Publish (`/products/:id/publish`) with grouped publishing
   checks (Complete/Missing badges, messages, progress, Open Step links,
   Refresh) and two footer actions: **Save Draft** and **Publish**. Publish is
   disabled until all checks pass and the product is a draft; after publishing
   both actions lock and the published state is shown. Step 5 gains Next:
   Publish, Step 1's header action becomes Review & Publish, and product-list
   Publish routes to the checks screen instead of publishing directly.

## Consequences

- Publishing is gated on complete content from all five authoring steps for both
  UI and direct API clients; older tests/products with only packages and
  itinerary are incomplete until content and media are added.
- Users get actionable per-step feedback before publishing instead of a single
  error, and the product cannot be published from a shortcut that bypasses
  checks.
- Save Draft updates audit/updated metadata but does not alter lifecycle.
- The checklist is deterministic and reusable; adding a future publishing
  requirement means extending the domain helper and its tests.

## Alternatives considered

- **Keep publish rules only in the UI.** Rejected because API clients could
  bypass checks and business rules belong in the domain/application layer.
- **Single generic `PRODUCT_PUBLISHING_CHECKS_FAILED` error.** Rejected to keep
  specific, stable error codes for each missing requirement and preserve
  existing package/itinerary codes.
- **Make Publish clickable and show errors after the click.** Rejected because
  disabled Publish + visible Missing rows makes readiness obvious immediately.
- **Auto-publish from the list.** Rejected because the final Publish screen is
  intended to be the single publishing checkpoint.
