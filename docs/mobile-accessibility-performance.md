# Mobile, accessibility and rendering audit — 30 November 2026

Scope: existing Frontkit storefront, guest checkout form, account screen and shared
administrative grid. This is a local audit and remediation, not production acceptance.
The store's colour palette, payment rules, shipping integration and state architecture
are preserved.

## Evidence and fixes

1. **Catalogue** — captured at 390 px. Cards and filters fit without horizontal
   scrolling. axe found nested regions with the same accessible name; the redundant
   region is removed. The outer named catalogue section remains.
2. **Product** — captured at 390 px, including image, variant and add-to-cart action.
   The action works. Form controls now use 16 px text rather than inheriting the
   smaller label size. Image resolution/cropping still reflects the legacy assets.
3. **Cart** — captured with one real local product. Quantity controls, subtotal,
   delivery explanation and checkout action remain usable on narrow screens.
4. **Checkout** — captured at 320 px. No horizontal overflow, but its native city
   selector contained **5,489 options** and the document **5,574 elements**. Fields
   computed to **13 px** text. The new search matches Bulgarian, English and postcodes
   and renders at most 50 matches plus the selected city. It retains selection across
   searches and language changes. Text is 16 px. A labelled native select preserves
   browser keyboard behaviour; a polite status reports results.
5. **Account** — captured at 320 px. Labels and recovery actions are present; input
   text is now 16 px. Login and password-reset workflows remain covered by existing E2E.
6. **Administrative grid** — exercised with isolated fixture accounts. axe found
   three equally named nested regions. The grid wrapper no longer creates a landmark;
   the focusable scroll region has a distinct localized “Table” name. Pagination and
   server filters remain unchanged. The table uses an accessible name instead of an absolutely positioned hidden
   caption, fixing a measured 341 px document width in a 320 px viewport. Role selectors also use 16 px text.

The announcement now belongs to the page banner instead of sitting outside landmarks.
At 320 px the old sticky header was 166.8 px tall against a 100 px anchor offset.
Headers are now in normal document flow on screens up to 900 px, avoiding a large
fixed obstruction on phones and at zoomed/reflow widths. Desktop anchors have a
144 px offset including the announcement.

## Regression checks

- `e2e/accessibility.spec.ts`: desktop/mobile Chromium axe scans of catalogue, account BG/EN, admin grid,
  product, populated cart and checkout BG/EN, without disabled rules or exclusions.
- Checks 320 px overflow, 16 px control text, keyboard skip-link focus, reduced motion,
  and retained city selection after search/locale changes.
- A 5,501-city fixture must render only 51 initial options and fewer than 500 total
  DOM elements after filtering, preventing the previous large-select regression.
- Unit coverage includes empty search, cap, no matches, both scripts, postcode,
  selected-city retention and locale changes. Search state lives in a per-instance
  Zustand store behind the feature hook; no HTTP calls are added to components.
- Local navigation/paint timing is attached to Playwright reports for diagnosis.
  It is an unthrottled local production build measurement, not real-user Core Web
  Vitals and not a production performance score.

Automated scans follow the [Playwright accessibility-testing documentation](https://playwright.dev/docs/accessibility-testing).
They catch a subset of accessibility problems. This audit does not certify WCAG
conformance, screen-reader usability or physical iPhone behaviour.

## Remaining release checks

- Physical iOS/Android and manual screen-reader testing, including completed checkout,
  validation errors, order history and administrative editing.
- Throttled production measurements (LCP, INP, CLS, transfer sizes) after production
  hosting, domain and final product assets are configured.
- Validate the cost of downloading the full carrier city dataset; rendering is bounded
  here, but the existing cached API still returns all cities.
- Improve missing/low-resolution legacy product photos before release.

Screenshots from this audit are stored locally under
`.local/audits/mobile-20261130/`; automated screenshots are in the Playwright report
and CI `browser-results` artifact. No customer data or credentials are included.

## Scanner compatibility

The current Playwright Firefox 1.65.1 / axe 4.14.1 combination reproducibly crashes
its content process with SIGSEGV during full-page scanning, both on macOS and Linux
CI. Legacy runner mode, single-worker execution, desktop viewport and disabling
Ion for diagnosis did not resolve it; none of those diagnostic overrides remain.
All axe rules run in both Chromium projects without exclusions. Firefox and WebKit
still execute every workflow, keyboard/reflow/control-size and city-search assertion,
but do not run axe injection. Revisit the scanner limitation when the upstream engine
changes. No test is marked skipped, and the coverage and CI gates are unchanged.
