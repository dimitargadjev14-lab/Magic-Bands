import { createHash } from 'node:crypto';
import { assertCustomerImportTarget, decodeLegacyCustomers } from './legacy-customer';
import { importCustomers } from './import-customers';
import type { DatabaseService } from '../database.service';
const user = {
  localId: 'firebase-1',
  email: ' Person@Example.test ',
  emailVerified: true,
  disabled: false,
  createdAt: '1600000000000',
  passwordHash: 'must-not-copy',
  customAttributes: '{"admin":true}',
};
const digest = (raw: string) => createHash('sha256').update(raw).digest('hex');
function decode(users: unknown[]) {
  const raw = JSON.stringify({ users });
  return decodeLegacyCustomers(raw, digest(raw));
}
test('validated export normalizes email, strips credentials/claims and rejects malformed or duplicate identities', () => {
  expect(decode([user])).toEqual([
    {
      localId: 'firebase-1',
      email: 'person@example.test',
      emailVerified: true,
      disabled: false,
      createdAt: '1600000000000',
    },
  ]);
  expect(decode([{ ...user, emailVerified: undefined, disabled: undefined }])[0]).toMatchObject({
    emailVerified: false,
    disabled: false,
  });
  expect(() => decodeLegacyCustomers('{}', '')).toThrow('checksum');
  expect(() => decodeLegacyCustomers('{}', 'a'.repeat(64))).toThrow('checksum');
  for (const raw of ['bad json', JSON.stringify({ users: [], nextPageToken: 'next' })])
    expect(() => decodeLegacyCustomers(raw, digest(raw))).toThrow();
  expect(() => decode([user, user])).toThrow('Duplicate');
  expect(() => decode([user, { ...user, localId: 'second' }])).toThrow('Duplicate');
  for (const patch of [
    { email: 'bad' },
    { emailVerified: 'true' },
    { createdAt: '999999999999999999999' },
    { disabled: 'false' },
  ])
    expect(() => decode([{ ...user, ...patch }])).toThrow();
});
test('CLI import target accepts only explicit development or staging, never production or test', () => {
  for (const host of ['localhost', '127.0.0.1'])
    expect(() =>
      assertCustomerImportTarget(`postgresql://user:pass@${host}/magic_bands`, 'development'),
    ).not.toThrow();
  expect(() =>
    assertCustomerImportTarget('postgres://user:pass@private/magic_bands_staging', 'staging'),
  ).not.toThrow();
  for (const [url, env] of [
    ['not-url', 'development'],
    ['https://localhost/magic_bands', 'development'],
    ['postgres://remote/magic_bands', 'development'],
    ['postgres://localhost/magic_bands_test', 'test'],
    ['postgres://private/magic_bands_staging', 'development'],
    ['postgres://localhost/magic_bands', 'production'],
  ])
    expect(() => assertCustomerImportTarget(String(url), String(env))).toThrow();
});
function database(rows: unknown[]) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(rows),
    $executeRaw: jest.fn().mockResolvedValue(2),
  };
  const db = { $transaction: jest.fn(async (run) => run(tx)) } as unknown as DatabaseService;
  return { db, tx };
}
test('dry-run classifies already-mapped and conflicting native emails without any writes', async () => {
  const users = decode([
    user,
    { ...user, localId: 'second', email: 'second@example.test' },
    { ...user, localId: 'third', email: 'third@example.test' },
  ]);
  const { db, tx } = database([
    { email: 'person@example.test', legacyFirebaseUid: 'firebase-1' },
    { email: 'SECOND@example.test', legacyFirebaseUid: null },
  ]);
  expect(await importCustomers(db, users, false, new Date())).toEqual({
    source: 3,
    apply: false,
    planned: 1,
    created: 0,
    alreadyImported: 1,
    existingEmail: 1,
  });
  expect(tx.$executeRaw).not.toHaveBeenCalled();
});
test('apply uses one transaction and a write lock, creates only customers with unusable passwords and preserved identity state', async () => {
  const users = decode([
    user,
    {
      ...user,
      localId: 'second',
      email: 'second@example.test',
      emailVerified: false,
      disabled: true,
    },
  ]);
  const { db, tx } = database([]);
  const now = new Date('2026-11-30T15:00:00Z');
  expect(await importCustomers(db, users, true, now)).toMatchObject({ created: 2, planned: 2 });
  expect(db.$transaction).toHaveBeenCalledTimes(1);
  expect(tx.$executeRaw.mock.calls[0]?.[0].join('')).toContain('LOCK TABLE');
  const [sql, date, payload] = tx.$executeRaw.mock.calls[1] as [string[], Date, string];
  expect(sql.join('')).toContain('\'customer\'::"Role"');
  expect(sql.join('')).toContain('!firebase-reset-required!');
  expect(date).toEqual(now);
  expect(JSON.parse(payload)).toEqual([
    expect.objectContaining({
      email: 'person@example.test',
      uid: 'firebase-1',
      disabled: false,
      verifiedAt: now.toISOString(),
      createdAt: new Date(1600000000000).toISOString(),
    }),
    expect.objectContaining({
      email: 'second@example.test',
      uid: 'second',
      disabled: true,
      verifiedAt: null,
    }),
  ]);
  expect(payload).not.toContain('must-not-copy');
  expect(payload).not.toContain('admin');
});
test('repeat apply never overwrites an existing account; UID/email mismatch fails before inserts', async () => {
  const users = decode([user]);
  const { db, tx } = database([{ email: 'person@example.test', legacyFirebaseUid: 'firebase-1' }]);
  expect(await importCustomers(db, users, true, new Date())).toMatchObject({
    created: 0,
    alreadyImported: 1,
  });
  expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  tx.$queryRaw.mockResolvedValue([
    { email: 'different@example.test', legacyFirebaseUid: 'firebase-1' },
  ]);
  await expect(importCustomers(db, users, true, new Date())).rejects.toThrow('UID/email conflict');
  expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
});
