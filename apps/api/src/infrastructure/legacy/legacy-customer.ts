import { createHash } from 'node:crypto';
import { z } from 'zod';
import { emailSchema } from '@magic/contracts';
const userSchema = z.object({
  localId: z.string().min(1).max(128),
  email: emailSchema,
  emailVerified: z.boolean().default(false),
  disabled: z.boolean().default(false),
  createdAt: z
    .string()
    .regex(/^\d+$/)
    .refine((value) => Number.isFinite(new Date(Number(value)).getTime())),
});
export function decodeLegacyCustomers(raw: string, checksum: string) {
  if (
    !/^[a-f0-9]{64}$/.test(checksum) ||
    createHash('sha256').update(raw).digest('hex') !== checksum
  )
    throw new Error('Legacy Auth checksum mismatch');
  const { users } = z
    .object({ users: z.array(userSchema).min(1), nextPageToken: z.never().optional() })
    .parse(JSON.parse(raw));
  if (
    new Set(users.map((u) => u.localId)).size !== users.length ||
    new Set(users.map((u) => u.email)).size !== users.length
  )
    throw new Error('Duplicate legacy identity');
  return users;
}
export type LegacyCustomer = z.infer<typeof userSchema>;
export function assertCustomerImportTarget(databaseUrl: string, environment: string) {
  const target = new URL(databaseUrl);
  const local =
    ['localhost', '127.0.0.1'].includes(target.hostname) && target.pathname === '/magic_bands';
  const staging = environment === 'staging' && target.pathname === '/magic_bands_staging';
  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    environment === 'production' ||
    !(local || staging)
  )
    throw new Error('Customer import requires the explicit development or staging database');
}
