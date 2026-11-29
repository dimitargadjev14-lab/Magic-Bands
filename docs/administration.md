# Administration

The application uses its own BG/EN administration interface at `/admin`, sharing the
Frontkit-derived tokens and components with the store. No paid theme is required.

| Screen                                     | Admin | Superadmin |
| ------------------------------------------ | ----- | ---------- |
| Overview: real total/active product counts | Yes   | Yes        |
| Accounts and role changes                  | No    | Yes        |
| Searchable, paginated role history         | No    | Yes        |
| Public contact email                       | No    | Yes        |

Customer and anonymous accounts cannot enter the panel. These UI restrictions are
also enforced independently in Nest guards; every API request resolves the current
database role. Role changes take effect for existing sessions. The frontend refreshes
identity after mutations, on focus and periodically; changing identity or role clears
private query caches. Public catalog/settings caches remain available.

## First owner and staff

Register and verify the intended owner's native account, then follow the explicit
one-time bootstrap command in [authentication](authentication.md). There are no
default administrator credentials in development or production.

A superadmin can search existing accounts by email, filter by role, sort and page through results (10/20/50 per page),
choose a role and apply it. New staff register and verify email before promotion.
Disabled or unverified accounts cannot be promoted. The API prevents removal of the
last active superadmin; role changes and audit records are committed together.
Only safe profile fields are returned, never password hashes or session/challenge data.

## Contact email

The first system setting is a public contact email, confirmed by the project owner.
Only superadmins can save it. Input is validated, trimmed and normalized by the API.
An empty field stores `null` and hides the link. The footer reads the public
`GET /store-settings` endpoint and updates after saving without a page reload.
This email is a customer-facing contact address, not the SMTP sender configuration.
The migration creates a singleton settings row with no prefilled email.

## Scope and verification

[Catalog editing and media management](catalog.md) are available at `/admin/products`
for admin and superadmin. Order administration, fulfillment and COD reporting remain P5.
Shipping/payment settings will follow checkout.

Unit tests cover state, UI, transports, controllers and persistence mapping.
PostgreSQL integration tests exercise permissions, current-session revocation,
bounded account lists, role audits and settings persistence. Playwright tests use real
sessions and APIs across desktop/mobile Chromium, Firefox and WebKit, including BG/EN.

`apps/api/test/admin-fixtures.ts` creates separate verified test identities per browser
project only in the isolated local `magic_bands_test` database. It validates both the
database name and hostname before writing and is run only by the E2E web-server setup.
It is not a production bootstrap command or an application endpoint.

Run `pnpm e2e` for all four browser projects, or `pnpm e2e:chromium`,
`pnpm e2e:mobile`, `pnpm e2e:firefox`, `pnpm e2e:webkit` individually.
Each browser run starts fresh API/web servers, avoiding shared per-IP rate-limit
budgets across independent browser suites without disabling production throttling.
Reports and traces are retained in separate per-project subdirectories.

Administrative lists now use the shared [P4.5 data grid and toaster](ui-refresh.md).
