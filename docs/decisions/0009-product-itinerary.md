# ADR-0009: Shared day-wise product itinerary with per-tier content

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-032](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [ADR-0008](0008-product-package-tiers.md), [api.md](../api.md)

## Context

The third stepper step must define one itinerary shared by all tiers, while
stays, transfers, activities, notes, and meals can differ for Budget, Standard,
and Premium. A trip can start on Day 1 or with an overnight journey and can
optionally end with an End Day. Per-day content references Supply stays and
activities and Destination-service destinations, and activities and notes need
ordering.

## Decision

1. Embed a nullable `itinerary` object on `Product` containing a shared
   `startEndType` (`starts_day_1`, `starts_day_1_end_day`,
   `overnight_start_end_day`, `overnight_start`) and ordered `days` (`start`,
   numbered `day` 1..N, optional `end`) with shared title,
   `overnightDestinationId` (selected from the product's destinations, resolved
   to `overnightDestinationName` in DTOs), and description. Structural
   validation enforces the pattern shape and sequential numbering in the domain
   entity.
2. Each day stores an object keyed by the canonical package tiers
   (`budget`, `standard`, `premium`), each with one ordered `items` array of
   discriminated entries: `stay` (`stayId`), `transfer` (start/end destination
   id + names + mode), `activity` (`activityId` + `leisure` boolean defaulting
   false for activities the customer does on their own), `note` (text), and `meals`
   (canonical breakfast/lunch/dinner subset). Keeping a single ordered list
   lets the planner intermix and reorder stays, transfers, activities, notes,
   and meals exactly as in the day editor. The UI shows the product's package
   display names on per-day tier tabs while backend tier keys remain canonical.
3. Resolve references in the application layer: stays through `StayRepository`,
   activities through `ActivityRepository`, and transfer destinations through
   `DestinationReferencePort`; DTOs expand stay name/destination/location/star
   rating/type, activity name/destination/category/duration, and transfer
   destination names.
4. Expose `PUT /api/v1/products/:id/itinerary` guarded by `product.manage`,
   preserve the itinerary on product PATCH when omitted, and require a saved
   itinerary before publishing (`PRODUCT_ITINERARY_REQUIRED`). Keep drafts
   nullable so Step 1/2 remain usable before Step 3.
5. Build Stepper Step 3 (`/products/:id/itinerary`) with start/end pattern and
   day-count controls, shared day cards, per-day tier tabs with Complete/
   Incomplete status, and a unified ordered row list per tier: drag-and-drop +
   up/down across all row types, Change/Edit dialogs, inline meal checkboxes,
   +Stay/+Transfer/+Activity/+Meals/+Note toolbar, and Copy day / Copy all days
   actions between tiers.

## Consequences

- One day skeleton is edited once while all tier variations remain independent.
- Referential integrity is enforced server-side rather than only by pickers.
- Future itinerary extensions can add fields inside day or tier content without
  changing the shared-day contract.
- Products cannot publish until an itinerary is saved, so earlier drafts need
  Step 3 completion.

## Alternatives considered

- **Duplicate the full day list per tier.** Rejected because day structure and
  narrative should stay identical across tiers; only bookings/details vary.
- **Store day keys/client ids.** Rejected: the server can derive canonical keys
  (`start-day`, `day-N`, `end-day`) from `kind`/`dayNumber`.
- **Keep separate per-type arrays (stays, transfers, activities, notes, meals).**
  Rejected because the editor needs one ordered list where different item types
  can be interleaved and reordered; a single `items` array preserves that order
  end-to-end.
- **Store denormalized stay/activity names only.** Rejected so renames in
  Supply propagate automatically and references are validated.
- **Require itinerary on Step 1 create.** Rejected because itinerary is authored
  on Step 3; nullability on drafts plus publish guard keeps the flow smooth.
