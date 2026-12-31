# ADR-0008: Canonical product package tiers with editable website labels

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-031](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [api.md](../api.md), [code-logic.md](../code-logic.md)

## Context

The Product stepper adds a second screen, **Packages**, where each product
offers one or more package tiers. Product and business reporting need a stable
backend tier vocabulary, but the website may want friendlier labels (for
example “Essential” or “Signature”). A product must include at least one tier
to be publishable, while Step 1 must remain usable before Step 2 is completed.

## Decision

1. Model tiers as an embedded `packages` list on `Product`, each entry
   `{ tier, displayName }` where `tier` is always one of the canonical backend
   keys `budget`, `standard`, or `premium` and `displayName` is the editable
   website label (defaulting to Budget, Standard, or Premium; 1–60 chars).
   Normalization sorts tiers canonically and rejects invalid/duplicate tiers
   and blank names.
2. Do not preselect tiers on new products. Because Step 1 saves a draft before
   Step 2, a newly created draft starts with `packages: []`; saving packages
   (`PUT /api/v1/products/:id/packages`) requires at least one tier, and
   `Product.publish` rejects products without any tier (`PRODUCT_PACKAGES_REQUIRED`).
   Step 1 product PATCH preserves existing packages when `packages` is omitted.
3. Add a dedicated authenticated `PUT /products/:id/packages` endpoint guarded
   by `product.manage`, with audit log `product.packages_updated`.
4. Build stepper Step 2 in the frontend as `/products/:id/packages` with three
   tier cards (Budget, Standard, Premium), canonical mapping badges, display
   name inputs, at-least-one validation, and stepper navigation between Steps 1
   and 2; product cards show package labels and link directly to Step 2.

## Consequences

- Backend consumers can always rely on `tier` while the website renders
  `displayName`; renaming a tier never changes its canonical identity.
- Products remain valid drafts during Step 1 without auto-selecting options,
  but cannot be published without at least one saved package tier.
- Future package details (pricing, inclusions, dates) can extend each package
  entry without changing the canonical tier contract.
- Explicit `packages: []` sent through product create/update is rejected while
  step-2 package replacement always requires at least one tier.

## Alternatives considered

- **Free-form tier names stored only as strings.** Rejected because the
  backend must always map tiers to Budget, Standard, and Premium.
- **Auto-select all three tiers on product creation.** Rejected to avoid
  implicit selections and because a product may offer only one or two tiers.
- **Require packages on Step 1 draft creation.** Rejected because packages are
  configured on Step 2; enforcing at package-save and publish keeps drafts
  editable while guaranteeing published products have a tier.
