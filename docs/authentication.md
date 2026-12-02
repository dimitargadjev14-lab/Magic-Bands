# Native authentication

Firebase is not used by the new application. The legacy `magic-bands` project remains
unchanged; its export is complete and five legacy customer profiles are imported in local/staging.
Owner access and a read-only Auth/Firestore export were verified on 2026-11-30; see
[the legacy migration inventory and plan](legacy-account-order-migration.md).

## Local development

Run `pnpm db:up`, `pnpm db:migrate`, then `pnpm dev`. PostgreSQL stores accounts,
roles, sessions and email challenges. Mailpit captures all local emails:
http://localhost:8025. Its SMTP listener is bound to localhost:1025.
Open http://localhost:3100/account, register with a 12–128 character password,
open the verification link from Mailpit and confirm before signing in.
Use the same hostname (`localhost`) for web and API so cookies share the same site.
No Firebase console credentials or API keys are needed.

## Identity and security boundaries

- Passwords use salted scrypt (N=131072, r=8, p=1), 64-byte keys and timing-safe comparison.
  Unknown-account logins perform the same password derivation with a dummy value.
- Random 256-bit opaque session tokens live only in HttpOnly, SameSite=Lax cookies.
  The database stores SHA-256 digests, never the bearer token. Sessions expire in seven days.
  Production cookies also require Secure. Each request resolves the current database role.
- Writes require the exact configured `WEB_ORIGIN`, including login and logout.
  Credentialed CORS is restricted to that origin. Profiles are returned with `no-store`.
- Verification/reset tokens expire in 30 minutes, are hashed in PostgreSQL and are
  atomically consumed. New requests replace the previous token of the same kind.
  Reset confirms email ownership, changes the password and revokes all sessions and
  outstanding links. Row locks prevent a concurrent old-password login creating a new session.
- Public registration/reset/resend responses are generic. Registration cannot overwrite
  an existing account. Login rejects disabled or unverified accounts without exposing which.
- Auth requests are limited to 60 per minute per IP and endpoint; the API default is 120.
  The default throttler storage is per process: configure shared storage and trusted proxy
  handling before scaling to multiple API instances.
- SMTP sends synchronously; delivery failures return a generic retryable error. A user can
  request a new verification/reset link. Durable order-email outbox processing remains P4.
- Browser state holds only an identity marker. TanStack Query owns the current profile.
  Identity/role changes, logout and password reset cancel/remove private queries while preserving
  public catalog/settings caches. Profile polling
  and window focus detect expired sessions; permissions always remain a server decision.
- Link pages require explicit confirmation and set a no-referrer policy. GET never consumes
  a token, so email scanners do not activate accounts or reset passwords.

## Roles and bootstrap

`customer` has no administrative permissions. `admin` manages catalog/orders.
`superadmin` additionally manages roles and settings. A shared permission guard is ready
for administration endpoints and later catalog/order mutations.
Only the superadmin role-change API can change roles. Role changes and audit records are
one transaction; an advisory lock serializes mutations and one-time bootstrap.
The final active superadmin cannot be demoted. No role is assigned from a client payload,
email allowlist, or Firebase legacy role.

After registering and verifying the owner's native account, run locally with an explicit
email (against the intended database):

```bash
BOOTSTRAP_EMAIL=owner@example.com pnpm --filter @magic/api auth:bootstrap
```

Bootstrap only promotes an existing verified active account and refuses if an active
superadmin already exists. It does not create an account or password. No automatic
superadmin is seeded. The [administration panel](administration.md) manages subsequent staff roles.

## Deployment prerequisites

Set `APP_ENV=production`, an HTTPS `WEB_ORIGIN` and verified `MAIL_FROM`.
Use `MAIL_MODE=resend` with a secret `RESEND_API_KEY` (HTTPS), or a credentialed
`SMTP_URL` using `smtps://` where the hosting plan permits SMTP.
See [domain email](domain-email.md) for sender and reply-to settings. The API refuses production
startup without these settings. Use HTTPS on the public web origin and same-origin
`NEXT_PUBLIC_API_URL=/api`; configure the fixed `API_INTERNAL_URL` at build and runtime.
Never point local tests at production.
Choose and verify a mail provider and sender domain before launch. Add scheduled deletion
of expired sessions/challenges and a retention policy for role audit records before release.

## Migration (local/staging customers imported)

Source: https://console.firebase.google.com/project/magic-bands/overview.
A separate read-only export contains five Auth profiles (three verified) and one legacy
order. The private archive remains outside Git. See [the migration plan](legacy-account-order-migration.md)
for UID mapping, account conflicts, password reset and read-only historical orders.
Five legacy profiles are imported as customers in each of local and staging. They must
set a new password using the reset flow; existing native accounts were preserved.
The owner excluded the legacy order. Firebase and production remain unchanged.
