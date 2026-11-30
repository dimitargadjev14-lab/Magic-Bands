import { randomUUID } from 'node:crypto';
import type { DatabaseService } from '../database.service';
import type { LegacyCustomer } from './legacy-customer';
type Existing = { email: string; legacyFirebaseUid: string | null };
export async function importCustomers(
  db: DatabaseService,
  users: LegacyCustomer[],
  apply: boolean,
  now: Date,
) {
  return db.$transaction(async (tx) => {
    // Serialize against registrations/role changes as well as another importer.
    if (apply) await tx.$executeRaw`LOCK TABLE "Customer" IN SHARE ROW EXCLUSIVE MODE`;
    const rows = await tx.$queryRaw<Existing[]>`SELECT email, "legacyFirebaseUid" FROM "Customer"`;
    let imported = 0;
    let existing = 0;
    const pending: LegacyCustomer[] = [];
    for (const user of users) {
      const mapped = rows.find((row) => row.legacyFirebaseUid === user.localId);
      if (mapped) {
        if (mapped.email !== user.email) throw new Error('Legacy UID/email conflict');
        imported++;
      } else if (rows.some((row) => row.email.toLowerCase() === user.email)) existing++;
      else pending.push(user);
    }
    let created = 0;
    if (apply && pending.length) {
      const payload = JSON.stringify(
        pending.map((user) => ({
          id: randomUUID(),
          email: user.email,
          uid: user.localId,
          disabled: user.disabled,
          createdAt: new Date(Number(user.createdAt)).toISOString(),
          verifiedAt: user.emailVerified ? now.toISOString() : null,
        })),
      );
      created = await tx.$executeRaw`
        INSERT INTO "Customer" (id, email, "passwordHash", "verifiedAt", disabled, role, locale, "createdAt", "updatedAt", "legacyFirebaseUid")
        SELECT id::uuid, email, '!firebase-reset-required!', "verifiedAt"::timestamp, disabled, 'customer'::"Role", 'bg', "createdAt"::timestamp, ${now}, uid
        FROM jsonb_to_recordset(${payload}::jsonb) AS u(id text, email text, uid text, disabled boolean, "createdAt" text, "verifiedAt" text)`;
    }
    return {
      source: users.length,
      apply,
      planned: pending.length,
      created,
      alreadyImported: imported,
      existingEmail: existing,
    };
  });
}
