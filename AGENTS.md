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
- The application must support Bulgarian and English. The next planned stage is P0.5:
  i18n foundation, followed by a free commercially licensed theme integrated through shared UI.
- BG/EN share the same URLs. Switching language must not navigate, reload or reset feature state.
  Remember the preference for SSR and future visits; do not introduce /bg or /en routes.
- Current payment scope is COD only; Stripe and Econt API integration remain deferred.
- Update roadmap checkboxes only after implementation and verification.

- Frontkit / Ember is the selected storefront theme; integrate its free MIT source only.
- Build an administrative panel with customer/admin/superadmin roles. Enforce permissions
  in the API; admin handles catalog/orders, superadmin additionally manages staff roles
  and system settings. Role management is never available through self-service profiles.
