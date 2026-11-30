# Staging acceptance — 30 November 2026

Environment: https://web-staging-7f27df2a.up.railway.app, Railway `staging`.
Application baseline: PR #14, dev `695de541d9e36fae0c701ad08ebda4719eb30c2c`.
This is an acceptance record, not a production or complete release sign-off.

## Verified through the deployed application

A dedicated product named `STAGING ТЕСТ — не се продава` started with one unit.
The existing catalogue products were not edited. A fresh guest browser completed
product → cart → checkout with a captured-mail test address and demo recipient data.

- Selected Sofia and Econt office Sofia Strelbishte (`1171`). The actual Econt demo
  endpoint returned a successful quote: goods €1.50, shipping €2.43, total €3.93,
  100 g, COD. The test-mode warning remained visible.
- Switched BG → EN on the same checkout URL; entered contact details survived.
- Submitted through the UI and reloaded the confirmation successfully.
- The pending reservation expiry was 24 hours after creation (within 1 ms).
- Checked stock through the authenticated management API: `1 → 0`.
- Used the admin orders grid search and detail UI to confirm, then cancel, with an
  explicit staging audit note. Both actions showed the success toast.
- Confirmed final `cancelled` state and both actions in the audit history.
- Checked stock restored to exactly one, then archived the test product.
- Read the guest receipt after cancellation: it also reported `cancelled`.
- Read all three captured Mailpit messages; each referenced this order.
- No shipment was created; shipment number remains null. No COD receipt/refund was
  recorded, and no external email delivery was enabled.

Order retained for audit: `20bfbca8-dbec-43bc-b41b-f45cf0b27ac8`.
Archived test product: `05ccb695-a8e7-45aa-9b87-bfef093e764f`.
The catalogue now has 39 stored products including that archived test record;
the original four published products remain unchanged. Test records were preserved
rather than deleting order history. Captured messages expire under the 24-hour policy.

## Remaining acceptance

- Mobile/browser acceptance beyond the already verified basic staging access matrix.
- Real 24-hour expiry worker observation; this run verified the stored deadline and
  explicit cancellation, not a full day of unattended operation.
- Production carrier credentials, shipping label printing, external email delivery,
  legal content, backups/restore, monitoring and release cutover.

The pre-existing isolated suite covers additional workflows; this record deliberately
lists only actions observed against Railway staging. No application code changed for
this acceptance run; documentation formatting is the relevant local check.

## Registered customer, address and demo shipment follow-up

A separate verified customer purchased a dedicated one-unit product for delivery to
an address in Plovdiv (city 33). The real demo provider returned the address quote.
BG/EN switching preserved the form, receipt reload worked, and the order appeared
in the customer history. Another order returned 404 and admin API access returned
403 for this customer. Admin UI confirmation and preparation succeeded.

Order: `839d3dc2-6fcf-4a5c-a9f8-93c8f20291a7`.
Archived product: `f7679515-6922-4f0b-9e41-249e5eb4431f`.

The first label request returned 503 and correctly left `shipmentStatus=uncertain`.
It was **not retried**. Read-only demo `getMyAWB` and `getShipmentStatuses`, followed
by the candidate PDF, found one matching test-phone shipment: `1051604519503`.
Its creation timestamp was within one second of the recorded label action. The PDF
matched the masked test recipient, exact Plovdiv address, sender office 1171, 100 g
and €1.50 COD. The existing reconciliation command linked that verified number
with an audit note; tracking reported awaiting handover to Econt in BG and EN.

The adapter previously parsed creation using the tracking-status schema, which
rejects explicit null delivery-status fields. The demo validation response returned
null for those fields. Creation now requires only a valid shipment number; tracking
keeps its separate validation. A regression test exercises null optional creation
statuses and rejects a missing shipment number. This addresses the observed contract
mismatch; the original raw create response was not retained, so its exact contents
cannot be reconstructed from logs.

The admin UI then refreshed tracking and simulated ship/deliver/paid/return/refund
with explicit simulation audit notes. These are application state/accounting entries,
not physical movement, carrier-confirmed delivery or money transfers. The return
explicitly restored inventory to one. The test product was archived, and the customer
UI displayed returned/refunded. Existing catalogue products were unchanged.

Provider contract reference: [Econt Shipments](https://ee.econt.com/services/Shipments/).

## Direct creation after the fix

Railway API deployment `83390381-bf3d-4246-9462-6ee9404c433f` (code `fa3a490`)
became healthy. A new, separate test order `5e6103a8-bbb7-4224-b068-8d8515a4d1bf`
then returned HTTP 201 on its **single** label attempt, stored demo shipment
`1051604519527` with `shipmentStatus=ready`, and refreshed tracking successfully.
No reconciliation or retry was needed. This final parser acceptance used the public
HTTPS API; the preceding customer/address/admin lifecycle used the browser UI.

The final test order was closed through explicitly noted simulated ship/return
commands with restocking. Product `7e130950-7a20-42d5-8723-f4dd086d514a` was archived.
All three acceptance products are archived with one unit each; the four original
published catalogue products remain unchanged. Demo labels remain as provider-side
test records awaiting handover; application lifecycle simulations do not change the
carrier's physical-delivery status.

Validation for the code change: `pnpm verify` passed, 271 tests and 100% statements,
branches, functions and lines; seven PostgreSQL integration scenarios passed.
The full GitHub browser matrix is enforced by the PR checks. Real external email,
real courier operations and unattended 24-hour expiry remain outside this acceptance.
