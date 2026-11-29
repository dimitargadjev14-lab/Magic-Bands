# Frontkit UI refresh (P4.5)

This phase precedes order administration (P5). It retains the free MIT Frontkit /
Ember source at `4184f429a88d77691963c20822a4c244d1a1aa3d`, its color tokens and
rounded controls, product gallery and cart/sidebar composition. See
[the source scope](frontkit-integration.md) and `licenses/frontkit-MIT.txt`.
The source's paid checkout/account/admin screens are not copied. Those views use
our existing application flows with the same controls, panels and spacing.

## Storefront

- Real catalog photography in the hero; placeholder illustration if none exists.
- Category/search filters, sorting by localized name or price, and 12 products per
  page over the complete published catalog response. Filters and order reset the
  page; language switching preserves state and URL without another API call.
- Selectable product thumbnails, mobile layouts and the existing configurator.
- Cart rows include a server-supplied image ID and retain authoritative prices and
  stock warnings. Old persisted order snapshots without an image remain readable.
- Separate order summaries in cart and checkout; honest shipping/COD information.
- Forms, account pages and administration share the same control styling.

## Action notifications

`shared/feedback/Toast` renders into the layout's stacking notification host.
Success notifications close after eight seconds; hover/focus pauses the timer.
Errors remain until dismissed. Both have keyboard-accessible translated dismissal
buttons and live-region semantics. Switching language updates visible messages.
Repeated add-to-cart actions have separate notification identities. Notifications
are scoped to the originating screen and disappear when that screen unmounts.

Saved roles/settings/products, failed mutations, uploads, authentication feedback,
add-to-cart and checkout submission errors use toasts. Loading and empty states,
field validation, stock changes, session recovery and the Econt demo warning stay
in context because the user needs them to complete the current task.

## Administrative grids

Products, accounts and role audit use the shared `DataGrid`, request-tree Zustand
controls and TanStack Query facade. They support search, status/role filters,
ascending/descending ordering, totals and 10/20/50 rows per page. Changing a filter
resets the page. Product/account ordering is by stored Bulgarian name/email;
audit ordering is by timestamp. An ID tie-breaker makes pages stable. On narrow
screens only the table scrolls horizontally, with a focusable labelled region.

`GET /admin/grid/{products,accounts,audit}` applies the complete query in PostgreSQL
before pagination. Counts and rows are read in a repeatable-read transaction.
Products require `catalog:manage`; accounts/audit require `roles:manage`.
Inputs are strict, bounded and validated against per-list filters. Private data
uses authenticated requests and `no-store`; credential fields are never selected.
Audit searches resolve matching actor/target email addresses and preserve deleted
identity IDs. The previous endpoints remain for compatibility, but grids do not
filter just their old 20/500-row subsets.

Tests cover UI controls, notification timing/dismissal, gallery selection, API
validation, SQL query shapes, real PostgreSQL permissions/paging and the complete
Playwright flows in Chromium desktop/mobile, Firefox and WebKit.

## Verification

231 unit tests with 100% statements/branches/functions/lines; 6 PostgreSQL integration
scenarios; 88 Playwright cases across four browser projects. Final cart presentation
was rechecked with `pnpm verify` and the six desktop cart/checkout scenarios.
