# ADR-0013: Use the Media Gallery picker upload for product media

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-034](../business-rules.md), [ADR-0012](0012-product-media-covers.md), [ADR-0010](0010-product-stepper-draft-persistence.md)

## Context

ADR-0012 introduced a dedicated `ProductMediaUploadDialog` behind separate
**Upload Desktop Images** and **Upload Mobile Images** buttons on Step 5. The
existing **Add Desktop/Mobile Images** Media Gallery picker already supports
multi-select and opening the shared multi-file upload dialog, so the separate
upload buttons and popup duplicated functionality on the product media screen.

## Decision

Remove the **Upload Desktop Images** / **Upload Mobile Images** buttons and the
dedicated `ProductMediaUploadDialog`. Both viewport sections now use **Add
Desktop Images** / **Add Mobile Images** to open the Media Gallery image picker.
Inside the picker, **Upload images** opens the existing multi-file upload dialog
(with Media Gallery folder selection/creation, per-file title/alt, destination,
source, and tags); uploaded assets are added to the picker selection and the
user confirms with **Add selected** to add them to that viewport.

All other decisions from ADR-0012 remain in force: the embedded `media` model
with separate desktop/mobile lists, single image / image carousel / single
video covers, validation and DTO resolution, `PUT /products/:id/media`, the
video cover picker with upload support, and the Step 5 autosave/session-draft
persistence.

## Consequences

- Step 5 has one consistent media-selection entry point per viewport and reuses
  the shared Media Gallery upload flow; no product-specific uploader to
  maintain.
- Uploading the same images for both viewports requires adding them in each
  viewport's picker (the same Media Gallery assets can be selected in both).
- The dedicated upload popup's "assign uploaded files to Desktop and/or Mobile
  in one step" shortcut is removed.

## Alternatives considered

- **Keep the dedicated upload buttons alongside Add Images.** Rejected as
  duplicate per direction to remove the separate upload entry points.
- **Route Add Images through the picker but keep ProductMediaUploadDialog.** Rejected to avoid dead code and two upload implementations.
