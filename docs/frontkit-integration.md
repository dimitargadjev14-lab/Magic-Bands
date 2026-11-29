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

## Current behavior and remaining scope

Navigation targets real catalog/story sections. Search and API error recovery retain
the existing state/query implementation. BG/EN changes do not navigate or reset state.
There are no fabricated reviews, stock claims, discounts, shipping promises, or demo
checkout/account/cart actions. Those features follow P1–P5 of the roadmap. Admin and
superadmin use a custom panel; the paid Frontkit kit is not part of this integration.

The current stage supplies a reusable visual foundation, not every page of the starter.
