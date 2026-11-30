# Staging backup, restore and monitoring

Scope: Magic Bands staging only. `main` and production are unchanged. The workspace
has a $10/month target, not a hard cap. No plan upgrade or workspace-wide limit change.

## Backups

Railway's live API rejected both native manual/scheduled volume backups on Hobby
(`only available for Pro workspaces`). Use the dedicated short-lived `backup` cron
service instead: `15 3 * * *` UTC (05:15 Sofia in winter, 06:15 in summer).
It uses PostgreSQL 17 `pg_dump`, custom format, no owners/privileges, consistent
snapshot, and rejects any database name other than `magic_bands_staging`.

The dump is encrypted before upload with AES-256-GCM using an independent 32-byte
`BACKUP_ENCRYPTION_KEY`. Private R2 keys have the form
`backups/staging/YYYY-MM-DD/<uuid>.dump.enc`, in `magic-bands-staging-media`.
The service downloads the ciphertext and compares SHA-256 before reporting success.
It deletes its temporary plaintext in a finally block and exits. It has no HTTP
server, public domain or persistent volume. Images keep their existing object keys;
backup objects are not inserted into ProductMedia and cannot be fetched via `/media`.

The encrypted format is `MBDB1` (5 bytes), nonce (12), authentication tag (16), then
ciphertext. AES-GCM authentication must succeed before attempting PostgreSQL restore.
The key is in Railway **backup only**, and locally in
`~/.local/share/magic-bands/secrets/railway-staging.json` (0600), outside Git.
Losing that key makes the archives unrecoverable. Keep an independent owner-controlled
copy before production; never put the key in the bucket alongside the archives.

The current R2 object credentials expire **30 December 2026**. Rotate them in both
API and backup before then. Do not replace the encryption key without preserving old
keys for existing archives. No automatic archive deletion is enabled: keep immutable
history during staging and review storage growth monthly. Current dump size is small;
CPU, RAM, egress and R2 usage still contribute to the target budget.

Limits: 120-second dump timeout, 64 MiB plaintext cap, 512 MB memory, no automatic
restart. If data outgrows these limits, the job fails visibly rather than silently
reporting an incomplete archive. This is a daily logical backup, not PITR; target
recovery-point loss can be up to 24 hours plus scheduling delay or failed runs.

## Restore procedure

1. Pick a verified object key from `backup_verified` logs. Download using the private
   R2 credentials; compare the SHA-256 in its metadata/log with the downloaded bytes.
2. Decrypt locally with the matching encryption key. Refuse a missing `MBDB1` header,
   short file, wrong key or failed authentication. The result must start with `PGDMP`.
3. Start a **new disposable PostgreSQL 17 container**, `--network none`, no published
   ports, tmpfs data directory, database `magic_bands_test`. Do not restore over dev,
   staging or production; do not start the application or outbox worker against it.
4. Copy the decrypted dump into that container and run:

   ```sh
   pg_restore -U magic -d magic_bands_test --no-owner --no-privileges \
     --exit-on-error --single-transaction /tmp/staging.dump
   ```

5. Compare public table counts and deterministic content fingerprints with the
   source snapshot; verify constraints, migrations, products, orders, role audit and
   outbox records. For a later backup, compare with evidence captured at backup time,
   not a source that has subsequently changed.
6. Remove the disposable container and local decrypted temporary copy after recording
   the result. Keep the protected archive and the recovery key separately.
7. Production recovery is a separate approval/cutover task: disable writes/workers,
   restore into a fresh service, reconcile post-backup orders, revoke old sessions,
   handle outbox replay deliberately, smoke test, then switch traffic. Never replay
   restored payment/shipment effects blindly.

## Monitoring

The `monitor` cron service runs every 15 minutes (`*/15 * * * *`, UTC). It tests
public web liveness (204), an unauthenticated storefront request (must be 401), and
authenticated `/api/health/ready` (200 with `status: ok`). It disallows redirects and
uses a 15-second timeout per request. Only this service receives the staging gate
credentials; it has no database password or R2 key. Success logs `staging_probe_ok`;
any failure logs only `operations_failed`, exits nonzero and is visible as a failed
Railway run. Cron runs do not overlap; a stuck run must be investigated.

This monitor runs on Railway itself: it is not independent monitoring of a total
Railway outage. It does not prove carrier, email delivery, R2 writes or outbox
freshness. CPU/RAM threshold monitors require Pro. External monitoring and
backup-freshness alerting remain production prerequisites.

API Nest logs use allowlisted events only (`application_info`, `application_error`,
`application_warning`, `order_worker_retry`). Startup failure logs `startup_failed`.
Raw exception messages, stack traces, HTTP payloads, URL queries and credentials are
not passed to that logger. Operations errors are similarly suppressed. This trades
raw stack diagnostics for safe event-level visibility; investigate with controlled
reproduction, not by enabling unrestricted production logs. Third-party web/database/
Mailpit/platform logs require their own access and retention review.

## Incident response

- Failed monitor: inspect web/API deployment state and health, then PostgreSQL;
  distinguish wrong gate credentials from service outage. Do not disable the gate.
- Failed backup: check private DB connectivity, pg_dump version, job size/timeout,
  R2 key expiry and encryption-key configuration. Preserve the last verified archive.
- `order_worker_retry`: inspect pending outbox/expiry work with restricted access;
  never dump message bodies or customer rows into shared logs.
- Uncertain shipment: follow the existing reconciliation procedure; no blind retry.

Reference: [Railway cron jobs](https://docs.railway.com/cron-jobs),
[Railway monitoring](https://docs.railway.com/observability).
