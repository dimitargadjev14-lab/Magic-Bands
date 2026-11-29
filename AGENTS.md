# Magic Bands working rules

- Read `ROADMAP.md` and preserve its accepted architecture and scope.
- Start each feature from current `dev` in `codex/<feature>`; PR target is `dev`.
- Keep `main` and the legacy `index.html` unchanged until the final release.
- UI calls feature facade hooks; HTTP lives behind repositories and the API client.
- Zustand owns local state; TanStack Query owns server state. No global SSR user store.
- Nest controllers call application use cases; Prisma stays in infrastructure.
- Keep features reusable through public exports and apply the checked file-size limits.
- Every new executable source file needs meaningful unit tests and 100% statements,
  branches, functions and lines. Include components, wiring and quality scripts.
- Do not shrink coverage globs or add coverage-ignore directives to pass gates.
- Add Playwright workflows as features become available, including failures/recovery.
- Run applicable checks; `pnpm verify:full` is the complete release/PR verification.
- Never run test resets or seeds against production. Use `magic_bands_test` for tests.
- Bulgarian/English i18n and the Frontkit visual foundation are implemented.
  Extend the shared tokens/components and preserve both languages in each new feature.
- BG/EN share the same URLs. Switching language must not navigate, reload or reset feature state.
  Remember the preference for SSR and future visits; do not introduce /bg or /en routes.
- Current payment scope is COD only; Stripe remains deferred. Econt JSON API is now approved for P4/P5: Bulgaria, office/address, recipient pays, 100 g per packed bracelet; demo until merchant account is configured.
- Update roadmap checkboxes only after implementation and verification.

- Frontkit / Ember is the selected storefront theme; integrate its free MIT source only.
- Build an administrative panel with customer/admin/superadmin roles. Enforce permissions
  in the API; admin handles catalog/orders, superadmin additionally manages staff roles
  and system settings. Role management is never available through self-service profiles.

- Authentication is native NestJS + PostgreSQL. Do not reintroduce Firebase SDKs.
  Firebase magic-bands is a future legacy export source only; migration strategy is deferred.
- Auth tests use isolated PostgreSQL and local Mailpit. Never send test emails externally.

- Frontkit P4.5 UI is implemented. Use shared Toast for action results; retain inline
  validation, blocking recovery and persistent order warnings. Keep BG/EN messages.
- Administrative lists use the shared DataGrid and server-side filtering, stable sorting
  and pagination. Reuse these for P5 orders; never filter only a fetched page.

- P5 order management is implemented. Preserve revision checks, row locks, inventory release
  semantics and per-command idempotency. Never automatically retry shipment creation
  after an ambiguous result. Manual reconciliation/absence checks require an audit note.
- COD received/refunded are manual accounting entries for the full goods subtotal;
  they never initiate money transfers. See docs/order-management.md for release limits.
