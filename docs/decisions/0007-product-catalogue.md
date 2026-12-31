# ADR-0007: Product catalogue with separate option collections and stepper-first authoring

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-028](../business-rules.md), [BR-029](../business-rules.md), [BR-030](../business-rules.md), [architecture.md](../architecture.md), [code-logic.md](../code-logic.md)

## Context

Curiomiles needs a Product module for community and customised trip products.
Products carry sales/positioning metadata (title, slug, operator, visibility,
product code, type, derived departure mode), traveller-fit data (destinations
with one mandatory primary, start/end points, age and group ranges, women-only
flag, event activity, audiences, themes), search/sharing copy, and rated
activity categories sourced from Supply Options. Audiences and themes must be
extensible from one shared place without hard-coded option lists in the form.
The editor is a stepper; only the first step (Product Details plus Search &
Sharing) is being built now, with later steps to follow. Products remain Draft
until explicitly published, and lifecycle must not be editable by clients.

## Decision

1. Persist products in their own `products` collection via the existing
   Clean Architecture layers (`Product` entity → `ProductRepository` →
   Mongoose repo/model → use cases → controller/routes).
2. Store “Who it's for” audiences in `product_audiences` and Product Themes in
   `product_themes` with lowercase unique `nameKey`, `sortOrder`, and lazy
   seeding of the requested defaults (Solo/Friends/Family/Couple and Weekend
   Getaways/Adventure/Luxury/Culture/Festivals/Wellness/Romantic Escapes).
   Expose GET/POST endpoints and a shared “Manage product options” dialog so
   both collections are editable from one place and immediately visible in
   forms.
3. Derive `departureMode` server-side from `productType` (Community → Fixed
   Dates, Customised → On Request) and treat it as read-only. Keep
   `operatedBy` and `productType` without server defaults; require `dmcName`
   and an http(s) `productLink` only when `operatedBy = dmc`.
4. Enforce lifecycle server-side: new products start `draft`; update preserves
   lifecycle/publication fields; `POST /products/:id/publish` transitions
   draft → published once with `publishedBy`/`publishedAt`. Validate every
   reference (destinations via `DestinationReferencePort`, event activity via
   `ActivityRepository`, audiences/themes via option repositories, activity
   ratings via Supply Options `activity_category`) in the application layer
   and store unique lowercase slugs/case-insensitive product codes.
5. Protect all `/products` routes and the frontend Product tab with backend
   RBAC permission `product.manage`. Build the frontend as a reusable stepper
   shell with step 1 (Product Details + Search & Sharing) plus the product
   list (search, filters, publish, edit) and keep step 2+ to be added later.

## Consequences

- Product data, option masters, and search/filter querying are isolated from
  supply and media modules while reusing destination, activity, and supply
  option resolution.
- Adding audiences/themes requires no deployment or schema migration, and the
  frontend never hard-codes options.
- The stepper page is ready for additional steps without changing the product
  contract; the first step is fully usable now for creating, saving, editing,
  and publishing products.
- Every product write validates references and uniqueness server-side, so
  clients cannot bypass business rules or edit lifecycle.
- Existing deployments must grant `product.manage` to relevant roles before
  the Product tab/API becomes available.

## Alternatives considered

- **Embed audiences/themes as hard-coded enums or JSON on the product.**
  Rejected because the user must add new values from one central place without
  code changes; separate collections match the Supply Options pattern.
- **Derive departure mode on the client only.** Rejected because the rule is a
  business invariant; it is persisted and derived in the entity, with the
  frontend only displaying it read-only.
- **Allow draft/published editing through the generic PATCH payload.**
  Rejected: lifecycle transitions need their own auditable publish action and
  must remain immutable through normal edits.
- **Build the full multi-step wizard up front.** Rejected because later steps
  are not yet defined; a single-step shell lets the first screen ship and
  verify cleanly while remaining extensible.
