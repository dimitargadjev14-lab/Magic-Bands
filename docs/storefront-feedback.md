# Storefront feedback — 30 November 2026

Single branch: `codex/storefront-feedback`, target `dev`. Main stays unchanged.

Acceptance checklist (checked only after implementation and verification):

- [x] 1 / 17: city and office search inside dropdowns; delivery/office disabled until city selection; clear old office on city change.
- [x] 2: accessible password visibility toggle for login, registration and password reset.
- [x] 3: checkout field errors and first-invalid-field focus.
- [x] 4 / 14: bounded phone input; accept local, +359 and 359 formats, normalize server-side.
- [x] 5: order number search accepts public number, numeric part, case and surrounding whitespace without widening access.
- [x] 6: admin order rows display contact name and order email.
- [x] 7: explicit sort labels for dates, names and emails.
- [x] 8: catalog item order survives language switching.
- [x] 9: responsive storefront navigation and controls, desktop/mobile visual review against free Frontkit.
- [x] 10: role-change confirmation and cancellation without mutation.
- [x] 11: keyboard-editable decimal price with dot/comma support.
- [x] 12: auto-generated editable SKU for new variants; existing server uniqueness validation remains.
- [x] 13: use profile email only when no checkout draft exists; preserve user edits.
- [x] 15: customer cancellation through own order details with ownership, revision, idempotency and inventory protection.
- [x] 18: shared accessible loading spinner.
- [x] 19: compact receipt, separated actions and mobile layout; demo warning remains visible.
- [x] 20: continue shopping returns to catalog after clearing the completed checkout attempt.
- [x] 100% unit coverage, integration and Playwright workflows; `pnpm verify:full`.

Shipment safety: ready Econt labels are automatically cancelled before local cancellation.
Uncertain provider results require explicit reconciliation and keep stock reserved; never
silently cancel only the local order while a carrier shipment may still be active.

## Verification

`pnpm verify:full` passed on 30 November 2026 for application commit `9dce708`:
format, lint, typecheck, architecture/file-size gates, 374 unit tests with 100% statements,
branches, functions and lines, build, 9 isolated PostgreSQL integration tests, and 156
Playwright checks (35 each in desktop Chromium, mobile Chromium, Firefox and WebKit;
16 protected staging-access/mailbox/session checks).

The WebKit workflow reproduces and guards against search-input blur swallowing the first
option click. Dropdown options and their trigger preserve search focus on mouse down;
keyboard navigation, Escape and outside-focus dismissal remain covered. Receipt screenshots
were reviewed at desktop and mobile sizes; controls remain within the viewport.

Carrier requests in automated tests use an isolated fixture. Successful cancellation and
ambiguous responses are covered without changing any live carrier shipment. Existing
staging order phone formats were checked for compatibility before deployment.

Linux CI additionally exposed wider fallback-font metrics at 320 px. The header now uses
an 18 px brand and hides only the decorative globe below 360 px, preserving the full
language label. All 16 targeted accessibility/storefront checks passed across the four
browser projects after this CSS correction; the original overflow assertions are unchanged.
