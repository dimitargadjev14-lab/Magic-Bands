# Storefront feedback — 30 November 2026

Single branch: `codex/storefront-feedback`, target `dev`. Main stays unchanged.

Acceptance checklist (checked only after implementation and verification):

- [ ] 1 / 17: city and office search inside dropdowns; delivery/office disabled until city selection; clear old office on city change.
- [ ] 2: accessible password visibility toggle for login, registration and password reset.
- [ ] 3: checkout field errors and first-invalid-field focus.
- [ ] 4 / 14: bounded phone input; accept local, +359 and 359 formats, normalize server-side.
- [ ] 5: order number search accepts public number, numeric part, case and surrounding whitespace without widening access.
- [ ] 6: admin order rows display contact name and order email.
- [ ] 7: explicit sort labels for dates, names and emails.
- [ ] 8: catalog item order survives language switching.
- [ ] 9: responsive storefront navigation and controls, desktop/mobile visual review against free Frontkit.
- [ ] 10: role-change confirmation and cancellation without mutation.
- [ ] 11: keyboard-editable decimal price with dot/comma support.
- [ ] 12: auto-generated editable SKU for new variants; existing server uniqueness validation remains.
- [ ] 13: use profile email only when no checkout draft exists; preserve user edits.
- [ ] 15: customer cancellation through own order details with ownership, revision, idempotency and inventory protection.
- [ ] 18: shared accessible loading spinner.
- [ ] 19: compact receipt, separated actions and mobile layout; demo warning remains visible.
- [ ] 20: continue shopping returns to catalog after clearing the completed checkout attempt.
- [ ] 100% unit coverage, integration and Playwright workflows; `pnpm verify:full`.

Shipment safety: ready Econt labels are automatically cancelled before local cancellation.
Uncertain provider results require explicit reconciliation and keep stock reserved; never
silently cancel only the local order while a carrier shipment may still be active.
