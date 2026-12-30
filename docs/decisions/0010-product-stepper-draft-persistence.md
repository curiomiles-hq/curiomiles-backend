# ADR-0010: Product stepper autosave and local draft persistence

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-028](../business-rules.md), [BR-031](../business-rules.md), [BR-032](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [ADR-0008](0008-product-package-tiers.md), [ADR-0009](0009-product-itinerary.md)

## Context

The Product editor is a three-step workspace (Product Details → Packages →
Itinerary). Previously, moving between steps unmounted the current step and
reloaded the product from the API, so unsaved edits on another step were lost,
and a draft created in Step 1 could feel disconnected from Step 2/3 work. Users
need to move freely between steps to verify Step 1 data while keeping Step 2
and Step 3 edits intact.

## Decision

1. Keep the MongoDB product document as the single source of truth. Each step
   owns an idempotent endpoint (`PATCH /products/:id` details,
   `PUT /products/:id/packages`, `PUT /products/:id/itinerary`); packages,
   itinerary, and option references remain embedded in one draft document
   instead of creating per-step collections or duplicating supply names.
2. Create the Draft product from Step 1 explicitly on Save, Next, or clicking a
   later stepper step with a valid form (validation errors keep the user on
   Step 1 with their data intact). New products cannot reach Step 2/3 without a
   persisted product id.
3. Autosave every step with a debounce when the current state validates
   (Step 1 ~1s for existing products, Step 2 ~0.7s, Step 3 ~1s). Saves are
   serialized through a promise queue and guard with an edit-version/snapshot
   check so a slow response never overwrites newer edits or clears a newer
   dirty state.
4. Mirror dirty form state to `sessionStorage` per tab and step key
   (`curiomiles:product-draft:<productId|new>:<details|packages|itinerary>`).
   When the user returns, a pending draft is restored and surfaced with an
   informational notice; once the backend confirms the saved state matches the
   form, the draft is cleared. Invalid/incomplete forms are never posted; they
   stay locally until valid.
5. Intercept stepper-card links and back/cancel links: valid state is flushed
   before navigating, while invalid state is already saved as a local draft and
   restored on return. A small status indicator reports Saving draft / Draft
   saved / Unsaved changes kept locally / Draft save failed. Explicit Save /
   Next buttons remain validation-gated.

## Consequences

- Switching steps no longer drops work; Step 1 data is persisted in the DB as a
  Draft before Steps 2 and 3 are used, and returning shows the saved values.
- Storage stays optimised: one product document with embedded packages and
  itinerary referencing destination/stay/activity ids; no duplicate name
  snapshots (except resolved display data in DTO responses).
- Autosave traffic is bounded by debounce and valid-state checks; background
  saves do not disable the form or overwrite typing.
- Incomplete work is preserved within the tab session; closing the tab discards
  only unsaved invalid drafts, while all valid work is already in MongoDB.

## Alternatives considered

- **Single mounted wizard holding all step state in memory.** Rejected because
  refresh/back navigation loses data and the file becomes a large coupled
  monolith.
- **Save only when clicking Save/Next.** Rejected as the direct cause of lost
  data when switching steps via the stepper.
- **Persist partial/invalid drafts through new backend endpoints.** Rejected to
  avoid expanding the domain schema with invalid intermediate states; drafts
  stay client-local until valid.
- **Use localStorage for drafts.** Rejected because drafts are tab-scoped
  working state; `localStorage` would leak stale drafts across tabs/devices.
