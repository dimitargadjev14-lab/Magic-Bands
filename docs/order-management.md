# Order management (P5)

The administrative workflow lives at `/admin/orders`; signed-in customers use
`/account/orders`. Both use the shared DataGrid, BG/EN translations on unchanged URLs,
request-scoped Zustand local state, repository-backed TanStack Query and action toasts.
Filters and stable date/ID sorting run against the complete database result before
pagination. Customer ownership is enforced in each API query, not inferred from email.
Guest checkout continues to use the private checkout capability; an order UUID alone
never authorizes receipt access. Guest purchases are not automatically linked by email.

## Lifecycle and inventory

`pending → confirmed → preparing → shipped → delivered`, with cancellation before a
shipment is sent and return after shipping/delivery. Pending orders expire after 24 hours;
an expired pending order cannot be confirmed even before the worker processes it.
Confirming keeps its inventory reservation until fulfillment or cancellation.

Every administrative command has a UUID idempotency key, expected revision and a
required note. A PostgreSQL row lock serializes commands against cancellation/expiry;
changes, inventory releases, audit and notification events commit together. Replaying
an identical command does not repeat its effects; changed inputs or stale revisions
are rejected. Cancellation restores reserved stock once. Returns restore stock only
when the administrator explicitly confirms the goods were inspected and are sellable.
Custom/made-to-order items have no stock reservation to restore.

COD receipt and refund records are manual accounting entries for the full immutable
**goods subtotal**; courier charges are paid by the recipient directly to Econt.
The UI requires a note/document reference and explains that recording does not move
money. Duplicate receipt/refund transitions are rejected. Partial refunds and automated
courier payout reconciliation remain outside this first workflow.

## Econt

The adapter uses the official [LabelService createLabel and ShipmentService getShipmentStatuses](https://ee.econt.com/services/Shipments/)
JSON methods. Creation sends the order reference, recipient details, office/address,
100 g per bracelet from the original quote, recipient-paid shipping and COD payable
in cash at Sofia Strelbishte (1171). Demo/production mode must match the order quote.
No courier pickup is requested automatically. Current local configuration remains demo.

Creation is allowed only after confirmation. Before the external request, the order
is durably marked `uncertain`. Timeouts, malformed responses and process crashes never
trigger automatic creation retries. An administrator checks e-Econt/support and either:

- links an existing shipment number, validated through the status endpoint; or
- explicitly attests that no shipment exists, records the verification reference and
  clears the uncertainty before a new creation attempt.

The second action must never be used merely because a request timed out. Linking is a
manual reconciliation decision and the note must identify how the match was verified.
Tracking is refreshed explicitly and stores the carrier's BG/EN status and check time;
business delivery/return and payment statuses remain explicit audited decisions.
Carrier label printing and live-account acceptance belong to release readiness.

## Notifications and authorization

Admin and superadmin can process orders; customers cannot call administrative APIs.
Private responses are `no-store`. Customers do not receive internal notes or staff IDs.
Order events use the existing transactional SMTP outbox with unique event identifiers,
leases, retry backoff and stable Message-ID. Repeated business requests enqueue one
event. SMTP delivery is at least once: an SMTP acknowledgement lost after delivery can
still cause a duplicate email; Message-ID alone is not an exactly-once guarantee.
Production email delivery and provider-side deduplication must be validated before release.

## Validation

Unit tests cover transitions, revisions, idempotency, transport, UI, repositories,
module/controller wiring and external failures. PostgreSQL integration exercises roles,
ownership, pagination, concurrent confirmations, expiry, ambiguous shipment recovery,
COD/refunds and audit/outbox cardinality. The `@orders` Playwright workflow exercises
admin processing and customer visibility in all four browser projects.
External-carrier fixtures are test-only, assert the isolated `magic_bands_test` database,
and do not create actual Econt shipments. No development/customer data is reset.

## Customer cancellation before dispatch

Customers may cancel their own pending, confirmed or preparing orders. Without a label,
the existing locked transaction cancels and releases inventory immediately. With a ready
label, the API first commits an uncertain shipment state and an audited command, then calls
[Econt deleteLabels](https://www.econt.com/developers/33-iztrivane-na-tovaritelnitsa.html).
Only a matching successful result permits the final locked cancellation, inventory release
and outbox event. The old label number is cleared; stock is released once.

A timeout, rejected response or process interruption leaves the reservation intact and
requires an administrator to reconcile with Econt. Neither a retry of the same command nor
a new customer command repeats the external request while the state is uncertain. The
existing reconciliation/absence-check workflow requires an audit note. The browser tests
use a deterministic carrier fixture, never a real shipment or cancellation.
