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

- Address delivery and another city through the deployed demo provider.
- Registered customer purchase and order history in staging.
- Demo shipment creation/tracking and the delivered/return/COD accounting lifecycle.
- Mobile/browser acceptance beyond the already verified basic staging access matrix.
- Real 24-hour expiry worker observation; this run verified the stored deadline and
  explicit cancellation, not a full day of unattended operation.
- Production carrier credentials, shipping label printing, external email delivery,
  legal content, backups/restore, monitoring and release cutover.

The pre-existing isolated suite covers additional workflows; this record deliberately
lists only actions observed against Railway staging. No application code changed for
this acceptance run; documentation formatting is the relevant local check.
