import { execFileSync } from 'node:child_process';
import { createCipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { z } from 'zod';

const configSchema = z.object({
  APP_ENV: z.literal('staging'),
  DATABASE_URL: z.string().url(),
  BACKUP_ENDPOINT: z.string().url().startsWith('https://'),
  BACKUP_BUCKET: z.string().min(1),
  BACKUP_ACCESS_KEY: z.string().min(1),
  BACKUP_SECRET_KEY: z.string().min(1),
  BACKUP_ENCRYPTION_KEY: z.string().regex(/^[A-Za-z0-9+/]{43}=$/),
});

export async function backupDatabase(env: Record<string, string | undefined>) {
  const config = configSchema.parse(env);
  const db = new URL(config.DATABASE_URL);
  if (db.protocol !== 'postgresql:' || db.pathname !== '/magic_bands_staging')
    throw new Error('BACKUP_REQUIRES_STAGING_DATABASE');
  const client = new S3Client({
    endpoint: config.BACKUP_ENDPOINT,
    region: 'auto',
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.BACKUP_ACCESS_KEY,
      secretAccessKey: config.BACKUP_SECRET_KEY,
    },
  });
  const directory = mkdtempSync(join(tmpdir(), 'magic-backup-'));
  try {
    const file = join(directory, 'database.dump');
    execFileSync('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', '--file', file], {
      timeout: 120_000,
      stdio: 'pipe',
      env: {
        NODE_ENV: 'production',
        PATH: env.PATH,
        PGHOST: db.hostname,
        PGPORT: db.port || '5432',
        PGDATABASE: 'magic_bands_staging',
        PGUSER: decodeURIComponent(db.username),
        PGPASSWORD: decodeURIComponent(db.password),
        PGCONNECT_TIMEOUT: '15',
      },
    });
    if (statSync(file).size > 64 * 1024 * 1024) throw new Error('BACKUP_SIZE_LIMIT');
    const dump = readFileSync(file);
    if (dump.subarray(0, 5).toString() !== 'PGDMP') throw new Error('INVALID_DATABASE_DUMP');
    const nonce = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      Buffer.from(config.BACKUP_ENCRYPTION_KEY, 'base64'),
      nonce,
    );
    const encrypted = Buffer.concat([cipher.update(dump), cipher.final()]);
    const body = Buffer.concat([Buffer.from('MBDB1'), nonce, cipher.getAuthTag(), encrypted]);
    const key = `backups/staging/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.dump.enc`;
    const hash = createHash('sha256').update(body).digest('hex');
    await client.send(
      new PutObjectCommand({
        Bucket: config.BACKUP_BUCKET,
        Key: key,
        Body: body,
        ContentType: 'application/octet-stream',
        Metadata: { sha256: hash },
      }),
    );
    const stored = await client.send(
      new GetObjectCommand({ Bucket: config.BACKUP_BUCKET, Key: key }),
    );
    const bytes = await stored.Body?.transformToByteArray();
    if (!bytes || createHash('sha256').update(bytes).digest('hex') !== hash)
      throw new Error('BACKUP_VERIFY_FAILED');
    return { key, bytes: body.length, sha256: hash };
  } finally {
    client.destroy();
    rmSync(directory, { recursive: true, force: true });
  }
}
