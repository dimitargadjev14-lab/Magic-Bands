# Configurator and cart

P3 adds a persistent guest cart at `/cart` and an add-to-cart section on public
product pages. Checkout, shipping, orders and stock reservations remain P4.

## Product configuration

Admins can enable **20/40-band customization** in the product editor. Publishing
such a product requires every variant to explicitly use made-to-order fulfillment.
Enabling customization does not publish the product or infer missing stock.
The imported legacy custom product (`legacyId = 105`) is identified by the new
migration and remains unpublished until an administrator reviews it.

The existing legacy policy is preserved, in integer EUR cents:

| Bands | Base | Per distinct colour | Minimum |
| ----- | ---: | ------------------: | ------: |
| 20    |  100 |                  20 |     120 |
| 40    |  150 |                  40 |     190 |

Allowed colours: red, yellow, green, dark green, purple, orange, blue and pink.
At least one is required; duplicates and unsupported values are rejected. Colour
order does not create another cart line. Different sizes/colour combinations do.
For customizable products the policy determines the price, rather than the fixed
variant price. The catalog shows the starting price; the product configurator
shows the server quote for the chosen configuration. Fixed-price variant offers
are omitted from custom-product JSON-LD.

## State and persistence

- `CartProvider` creates a Zustand store per provider tree, including SSR.
  The configurator also owns an isolated Zustand store for size/colour selections.
- Only product/variant IDs, quantity, configuration and the previously observed
  unit price are stored in versioned `magic-cart-v1` localStorage. There are no
  account identifiers or customer/contact details in the cart.
- Storage is read after hydration and schema-validated; corrupt/incompatible data
  becomes an empty cart. Blocked storage leaves an in-memory cart with a warning.
- Quantity is bounded to 1–99 and the cart to 50 lines. Identical selections merge.
- The cart belongs to this browser, including across account changes. It is not
  synchronized between devices. Concurrent tab editing is not synchronized.
- BG/EN switching preserves selections, quantities, URL and server query keys.

UI → facade hooks → TanStack Query → repository → HTTP client is preserved.
Zustand performs no HTTP. Previously observed prices only detect changes; the
request strips them and the server rejects unexpected price fields.

## Server quote

`POST /cart/quote` is a read-only public endpoint with strict input validation,
existing API rate limits and `Cache-Control: no-store`. It loads currently active
products and variants from PostgreSQL, validates configuration and calculates
current prices and stock availability. Duplicate request lines are rejected.
Unavailable products, removed variants, invalid configurations and excessive
quantities are returned as explicit line issues. A subtotal is informational;
`valid` is false for an empty cart or any invalid line.

The UI rechecks on cart entry, item changes, window focus and explicit retry.
It reports changed prices and insufficient stock, supports removal even while the
API is unavailable, and hides the total during requests/errors. A quote does not
reserve stock and must never be treated as a checkout authorization. The [P4 checkout](checkout.md)
re-reads and validates inside its inventory/order transaction before accepting an
order. Successful checkout consumes purchased quantities while preserving other
cart items and later additions.

## Verification

Unit tests cover contracts, policy, persistence corruption/storage failures,
provider isolation, language switching, retry, quantity updates and UI warnings.
PostgreSQL integration verifies live price/stock changes, strict price rejection,
archived/removed records, custom pricing and the absence of stock mutation.
Playwright covers normal-cart recovery and guest customization in all four browser
projects, alongside the existing product administration and auth workflows.
