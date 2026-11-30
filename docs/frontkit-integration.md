# Frontkit / Ember integration

Source: https://github.com/thefrontkit/nextjs-ecommerce-starter

Pinned upstream commit: `4184f429a88d77691963c20822a4c244d1a1aa3d`.
The upstream MIT notice is preserved in `licenses/frontkit-MIT.txt`.

## Adapted scope

- `app/globals.css`: light theme OKLCH tokens, focus, touch targets and reduced motion.
- `components/layout/store-header.tsx`, `store-footer.tsx`, `skip-link.tsx`:
  announcement/header/navigation/footer composition and skip navigation.
- `components/storefront/hero-banner.tsx`: full-width hero, content overlay, CTA and craft strip.
- `components/storefront/product-card.tsx`: 3:4 media area and compact product information.

Adapted components are tested application code, not vendor exclusions. Large upstream
components were split and rewritten around existing facade hooks, translations and API
contracts. Styles use shared CSS tokens without adding a second component framework.

## Assets and dependencies

No upstream photographs, Google Fonts, Lucide icons, shadcn/Base UI code or package
dependencies are copied. System fonts support both Cyrillic and Latin; decorations are
text and original SVG artwork in `apps/web/public/artwork`. These illustrations are
explicitly labelled and are not presented as photographs of the actual product.
Product media will replace them in P2. The package lock is unchanged by this integration.

## Current behavior and scope

P4.5 extends the foundation into the catalog controls, product gallery, cart rows
and separate order summary. Native account, checkout and administration screens
use the same tokens, rounded controls, cards and responsive layouts. Product photos
come from the store's own imported media. System fonts support Cyrillic and Latin.

Action feedback uses a shared toaster; administrative products/accounts/audit use
server-paginated grids. See [UI refresh](ui-refresh.md) for behavior and test scope.
The paid Frontkit kit is not part of this integration. Checkout and administration
are our own application screens, styled consistently with the free storefront.

November feedback update: the responsive header now uses a native modal navigation drawer
and the existing Frontkit tokens. Password visibility and navigation icons use the pinned
`lucide-react` package (ISC license); this is an added dependency after the initial theme
integration. Checkout and administration remain custom application screens.
