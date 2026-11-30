import 'reflect-metadata';
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { DatabaseService } from '../database.service';
import { assertCustomerImportTarget, decodeLegacyCustomers } from './legacy-customer';
import { importCustomers } from './import-customers';
export async function runCustomerImport() {
  assertCustomerImportTarget(process.env.DATABASE_URL ?? '', process.env.APP_ENV ?? 'development');
  const file = process.env.LEGACY_AUTH_FILE;
  if (!file) throw new Error('LEGACY_AUTH_FILE required');
  const users = decodeLegacyCustomers(
    await readFile(file, 'utf8'),
    process.env.LEGACY_AUTH_SHA256 ?? '',
  );
  const db = new DatabaseService();
  try {
    const report = await importCustomers(
      db,
      users,
      process.env.APPLY_LEGACY_IMPORT === 'yes',
      new Date(),
    );
    process.stdout.write(JSON.stringify(report) + '\n');
  } finally {
    await db.$disconnect();
  }
}
void runCustomerImport().catch(() => {
  console.error(
    'Customer import failed; check target, checksum and identity conflicts. No credentials are logged.',
  );
  process.exitCode = 1;
});
