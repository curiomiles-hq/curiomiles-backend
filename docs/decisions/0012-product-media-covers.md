# ADR-0012: Product media with separate desktop/mobile images and cover variants

- **Status:** Superseded by [0013](0013-product-media-picker-upload.md)
- **Date:** 2026-12-30
- **Deciders:** Product / Engineering
- **Related:** [BR-034](../business-rules.md), [BR-025](../business-rules.md), [BR-026](../business-rules.md), [BR-027](../business-rules.md), [ADR-0007](0007-product-catalogue.md), [ADR-0010](0010-product-stepper-draft-persistence.md), [ADR-0011](0011-product-inclusion-exclusion-faq.md), [api.md](../api.md)

## Context

The fifth stepper step collects product media for the website. Desktop and
mobile need separate image sets, each image set needs a cover that can be a
single image, a multi-image carousel, or a single video, and images can be
selected from the Media Gallery service or uploaded directly from this screen.
The upload popup must be able to add multiple images and place them into
Desktop, Mobile, or both. The screen must also follow the existing stepper
autosave and session draft behavior.

## Decision

1. Embed a nullable `media` object on `Product`: `{ desktop, mobile }`. Each
   viewport stores `{ items: string[], cover }`, where `items` are 1–30 unique
   ordered Media Gallery image asset ids, and `cover` is required:
   - `single_image` with exactly one `mediaIds` entry that belongs to the
     viewport's `items`;
   - `image_carousel` with 2–10 unique `mediaIds` entries that all belong to
     the viewport's `items` (order defines carousel order);
   - `video` with exactly one `mediaIds` entry referencing a video Media Gallery
     asset (independent of the image list).
2. Validate shape/rules in `product-media.entity.ts` (`PRODUCT_MEDIA_INVALID`,
   `PRODUCT_MEDIA_ITEMS_REQUIRED`, `PRODUCT_MEDIA_COVER_REQUIRED`,
   `PRODUCT_MEDIA_COVER_INVALID`) and resolve asset existence/type in the
   application layer through `MediaAssetRepository` (`PRODUCT_MEDIA_ITEM_INVALID`,
   `PRODUCT_MEDIA_VIDEO_COVER_INVALID`). DTOs resolve every item and cover item
   to a media summary (`url`, `mediaType`, `mimeType`, `title`, `alt`, `width`,
   `height`, `durationSeconds`) while keeping cover `type` and `mediaIds`.
3. Expose `PUT /api/v1/products/:id/media` guarded by `product.manage`, allow
   optional `media` on product create/update (PATCH preserves existing media
   when omitted), keep drafts nullable, and write audit log
   `product.media_updated`. Publishing is not gated on Step 5 yet.
4. Build Stepper Step 5 (`/products/:id/media`) with independent Desktop and
   Mobile sections. Each section has a Media Gallery multi-select image picker
   (upload-capable), a direct multi-image upload popup that uploads into a
   Media Gallery folder and adds the uploaded assets to Desktop, Mobile, or
   both, reorder/remove controls, click-to-toggle cover selection on images
   (one = single image, multiple = carousel), and a video cover picker from
   Media Gallery with video upload support.
5. Reuse the ADR-0010 autosave/queue/sessionStorage draft strategy with the
   draft key step `media`; the shared `MediaPickerDialog`/`MediaUploadDialog`
   are extended with an optional media-kind filter so the same gallery can
   pick and upload videos for covers.

## Consequences

- Desktop and mobile media are managed independently without duplicating
  uploads; the same Media Gallery asset can be reused in both.
- Cover state is explicit and validated server-side for all three variants, so
  clients do not infer carousel vs single cover from list length alone.
- Product media references stay lightweight (asset ids) and resolve current
  Media Gallery URLs/metadata in DTOs; deleting a gallery asset later leaves
  product references without a resolved preview.
- The upload popup is separate from the Media tab upload dialog because it adds
  target selection and folder choice while sharing the same upload utilities.

## Alternatives considered

- **Single media list for both desktop and mobile.** Rejected because the
  screen requires separate image selections and covers per viewport.
- **Store copies of media URLs/metadata on the product.** Rejected to keep
  Media Gallery as the source of truth and match stay/activity id references;
  DTOs resolve current asset data.
- **Infer cover kind from selection count (no `type` field).** Rejected because
  future video/carousel rules and explicit API contracts are clearer with a
  stored discriminated type.
- **Allow video inside viewport image `items`.** Rejected: image lists and
  carousel cover rules stay simple; video is a cover-only variant selected from
  Media Gallery.
- **Directory upload into the Media tab only.** Rejected because Step 5 needs
  multi-image uploads assigned straight into Desktop/Mobile in one popup.
