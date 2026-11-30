# Magic Bands

E-commerce refactor foundation: Next.js/React, NestJS, PostgreSQL/Prisma, TypeScript.
The existing `index.html` remains the legacy shop. The new application is under
`apps/`; it offers a bilingual catalog, native accounts, product administration, customization and a persistent cart. Checkout is next.

## Local setup

Requirements: Node 22.22.2 (`.nvmrc`), Corepack/pnpm 10.14.0 and a running Docker engine.

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm db:up
cp .env.example apps/api/.env
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm exec turbo build --filter='./packages/*'
pnpm dev
```

Open <http://localhost:3100>; the API catalog is <http://localhost:4100/products>.
The API loads `apps/api/.env`. Browser requests default to same-origin `/api`.
For a different backend set `API_INTERNAL_URL` in `apps/web/.env.local` before
building and at runtime. It defaults to `http://127.0.0.1:4100`; Next.js proxies
requests there and server-rendered product pages/sitemap use it directly.

The development command also starts local S3-compatible image storage on port 59000,
with persistent files in ignored `apps/media/.local/`.

Docker binds only localhost: development PostgreSQL uses port 55432 and persistent
volume `magic-bands_magic-data`; disposable test PostgreSQL uses port 55433 and tmpfs.
`pnpm db:down` stops both. Seed is idempotent and restricted to named local databases.
Do not reuse sample credentials outside local development.

## Architecture

- UI → feature facade → TanStack Query → repository → typed API client → Nest API.
- Zustand owns local catalog filters and the persistent browser cart; API data lives only in the query cache.
- Providers create state per tree/request, not in shared global server instances.
- Controller → application use case → store interface → Prisma infrastructure.
- Product prices are integer cents. Zod contracts validate API results.
- Database constraints reject negative prices, blank names and unsupported currency.
- Prisma migrations are committed; schema changes require a new migration.

The catalog reads products from PostgreSQL, with category/search filters and detail pages.
Admins create products, variants and photos through the protected administration panel.
See [catalog and Firebase import](docs/catalog.md) for data, image storage and migration details.
See [configurator and cart](docs/cart.md) for pricing, persistence and server quote rules.

## Verification

```bash
pnpm verify          # format, lint, types, architecture/size/manifest, 100% unit coverage, build
pnpm exec playwright install chromium firefox webkit
pnpm test:integration # requires local media server; see docs/catalog.md
pnpm e2e
# or, after browser installation:
pnpm verify:full
```

Integration and E2E use `TEST_DATABASE_URL`, defaulting to the local test database
shown in `.env.test.example`. They refuse other database names or remote hosts.
Integration tests reset this isolated database; never point them at a valuable database.
Playwright starts production builds of the API and web app itself and refuses to
reuse running servers on their ports. Stop `pnpm dev` before running it.

Jest includes all handwritten runtime code under web, API, shared runtime packages
and quality scripts, including source files never imported by a test. Static config,
SQL migrations and CSS are checked by their respective build/integration/browser
checks; generated code, declarations, fixtures and tests are not unit coverage targets.
No application layer is excluded. Four metrics must all equal 100%.

Playwright runs the foundation workflow on desktop Chromium, mobile Chromium,
Firefox and WebKit. Only the deliberately failed first request in the recovery test
is intercepted; the successful requests use the actual API and PostgreSQL.
Workflow IDs are checked by the E2E manifest and expand alongside future features.
CI publishes coverage and browser reports, screenshots and failure traces.

## Git and CI

Feature branches start from `dev` and merge through PRs into `dev`. Only a completed
release merges `dev` into `main`. CI runs static checks, unit coverage, production
build, real database integration and all browser workflows. `Required checks` is the
aggregate merge gate and fails when a dependency fails, is skipped or is cancelled.

The repository owner must enable protection for both `dev` and `main`: require PRs,
require `Required checks`, require up-to-date branches, resolve conversations, apply
rules to admins, prohibit force pushes and deletion. The ready API payload is in
[`docs/branch-protection.json`](docs/branch-protection.json). CI configuration alone
does not enforce GitHub branch protection. Collaborator Write access cannot change it.

## Environment separation

Development uses local credentials and one database; tests use a separate disposable
database. Staging and production must each have their own database, origin, secrets
and media buckets. Templates are in `infra/staging.env.example` and `infra/production.env.example`.
They are not deployed by this foundation workflow. Provide
`DATABASE_URL`, `PORT`, `WEB_ORIGIN`, `API_INTERNAL_URL`, and `SITE_URL` explicitly.
Keep `NEXT_PUBLIC_API_URL=/api`; see [hosting notes](docs/hosting.md).
Never expose `DATABASE_URL` or future courier/payment secrets via `NEXT_PUBLIC_*`.

## Reference

Lint/architecture/file-size rules and test organization were adapted from the local
LevelUpMethod project at commit `15f311d0ded67929e74fcaa4c7c5a7e5b7c98ac8`.
Unlike its narrower coverage configurations, this foundation covers UI and runtime
wiring too. Jest 29/ts-jest and Prisma 6 are pinned deliberately to the verified
Node 22 toolchain; dependency upgrades should be isolated and pass the same gates.
See [`ROADMAP.md`](ROADMAP.md) for the full product plan and planned COD checkout and deferred Stripe/Econt integrations.

## Languages

The storefront uses i18next/react-i18next with Bulgarian as default and English as
an alternative. The language button updates the current page without navigation
or resetting feature state. `magic_locale` stores the preference for a year;
server rendering reads it, while unsupported values fall back to Bulgarian.
Each provider has an isolated instance; no global request language is shared.

UI dictionaries live in `apps/web/src/shared/i18n/messages/<locale>/<namespace>.json`.
Unit tests require matching nonempty keys. Products use a normalized
`ProductTranslation` table. Both translations travel in one catalog payload,
so changing language needs no HTTP request and retains the query cache. Missing
product translations fall back to the source name. Future descriptions/categories
can extend this pattern; a future locale-specific API must include locale in its cache key.

Set server-side `SITE_URL` in the web deployment environment before building
(the default is localhost). Metadata uses the request language and the client
updates title/description and document language after switching. There is one
canonical URL and sitemap entry per page, with no locale-specific hreflang targets.
Separate search-indexed pages for each language are deliberately outside this URL strategy.

Before previewing existing local data, run `pnpm db:migrate && pnpm db:seed`.
The translation migration preserves existing names as Bulgarian translations.

## Storefront theme

The current catalog uses the free Frontkit / Ember visual foundation, adapted to our
state architecture and BG/EN translations. See [integration details](docs/frontkit-integration.md)
for the pinned upstream source, MIT notice, asset provenance and implemented scope.
Product cards use uploaded photos; products without photos retain a placeholder.

## Accounts and authentication

Authentication now runs entirely in NestJS + PostgreSQL. Start local services with
`pnpm db:up`, apply migrations and open `/account`. Verification/reset messages are
captured by [Mailpit](http://localhost:8025). See [authentication setup](docs/authentication.md)
for session security, role bootstrap, production SMTP configuration and deferred Firebase migration.

## Administration

Open `/admin` with an admin or superadmin account. Superadmins manage staff roles,
view role history and set the public contact email displayed in the store footer.
See [administration setup and permissions](docs/administration.md). Product editing is available at `/admin/products`; order operations follow checkout.
