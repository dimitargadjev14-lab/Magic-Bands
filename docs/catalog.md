# Catalog and product administration

Admins and superadmins can create, edit, publish and archive products at
`/admin/products`. Customers cannot access these actions; Nest checks permissions
independently on every request, including image uploads.

## Product data

- BG/EN names, descriptions, category labels and variant names.
- Globally unique, case-normalized variant SKUs, EUR prices in integer cents,
  stock quantities or made-to-order fulfillment.
- Unknown fulfillment remains unpublished. A draft variant can have no price;
  publishing requires a known fulfillment mode and a positive price.
- Up to 30 variants and 8 images per product. The administrative list shows up to
  500 products and supports searching names/SKUs. Server pagination is needed
  before the catalog exceeds that bound.
- Revision checks prevent silent overwrites from concurrent editors. A conflict
  refreshes the list; cancel and reopen the product to edit the current revision.
- Archiving hides a product from public listing/detail while retaining its row.
  Removed variants are marked inactive and their SKUs remain reserved.
- The store supports category/name filtering, linked product detail pages,
  variant selection, availability and same-URL language switching.
- Product names/descriptions are server rendered. Each product has canonical
  metadata, safe JSON-LD and an entry in the public-product sitemap.
  Cart and purchasing remain the following roadmap stages.

UI uses facade hooks, query/mutation state and repositories. HTTP is confined to
the API clients. PostgreSQL stores product/translation/variant/media records;
image bytes live in object storage.

## Images

Uploads accept JPEG, PNG and WebP up to 5 MiB. The image processor validates the
actual decoded format, limits input to 20 million pixels, rejects multipage images,
strips metadata and outputs WebP within 1600 × 1600 pixels. Arbitrary image URLs,
SVG and HTML uploads are not accepted.

The API uses [S3 PutObject](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/command/PutObjectCommand/)
and [GetObject](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/command/GetObjectCommand/).
Processing uses [Sharp's bounded decoder](https://sharp.pixelplumbing.com/api-constructor/)
and [resize](https://sharp.pixelplumbing.com/api-resize/).
Public image URLs contain generated UUIDs and serve only processed WebP with
`nosniff` and immutable caching. Removing an image from a product detaches it;
it does not delete stored bytes or break previous references. Orphan retention/
cleanup should be configured with the production storage provider before launch.

### Local storage and tests

`pnpm dev` also starts `@magic/media`, a local S3 emulator (S3rver) on
`127.0.0.1:59000`. Files persist in ignored `apps/media/.local/`.
This emulator is development/test tooling, not a production storage service.
Local credentials are `S3RVER` / `S3RVER`. The buckets are `magic-media` for
development and `magic-media-test` for browser/integration tests.

Before standalone integration tests, start it in another terminal:

```bash
pnpm --filter @magic/media start
```

Playwright starts it when unavailable or reuses the local emulator with the
separate test bucket. Test identities/products remain in `magic_bands_test`.
Stop the web/API development servers before E2E, as before.

### Production configuration

Provide an existing S3-compatible bucket and scoped credentials:

- `MEDIA_ENDPOINT`: HTTPS S3 endpoint.
- `MEDIA_BUCKET`: bucket name.
- `MEDIA_ACCESS_KEY` / `MEDIA_SECRET_KEY`: server-only credentials.
- `MEDIA_REGION`: provider region (default `us-east-1`).

Production startup rejects missing media configuration and does not create
buckets automatically. Configure durability, backup and lifecycle policies with
the chosen provider. Never expose these secrets through `NEXT_PUBLIC_*`.

## Firebase product export and local import — 2026-11-29

The public `magic-bands` Firestore `products` collection was read without mutations:
37 documents, 5 embedded JPEG images, no additional page. Auth profiles and orders
were not read/exported. The original JSON, extracted JPEGs and checksum manifest
are saved locally outside Git at:

```text
~/.local/share/magic-bands/exports/2026-11-29/
  products-firestore-page1.json
  manifest.json
  images/
```

Original JSON SHA-256:
`53e9ee9d2e5325fa7f905fa999ef80ddf5889432d03e67bb4b157633594dca8a`.

The owner explicitly chose to leave missing-stock products unpublished.
The local import created all 37 products: 4 published with recorded stock 1,
33 unpublished, including the custom bracelet with an unset price.
Five images were processed and stored separately. The unchanged demo seed product
was archived. No Firebase document was edited or removed.

Prices retain the source EUR amounts (verified against the legacy formatter).
English labels were supplied through an explicit translation map; original BG
names, including literal percent signs, are preserved. No discount percentages,
unknown stock levels or made-to-order promises were inferred. Review drafts
before publishing. The legacy custom bracelet remains a draft until P3 implements
its configuration/pricing rules; original fields remain in the immutable export.

Dry run (default, no writes):

```bash
LEGACY_EXPORT_FILE=/absolute/path/products-firestore-page1.json pnpm --filter @magic/api products:import
```

To apply to the local development database, add `APPLY_LEGACY_IMPORT=yes`.
The importer refuses test/remote databases, incomplete exports and mismatched IDs.
Legacy IDs are unique and recorded atomically with products. Repeated runs skip
existing products, preserving subsequent administrator edits. The original export
is the source of truth for migration review; this is not a live Firebase sync.
