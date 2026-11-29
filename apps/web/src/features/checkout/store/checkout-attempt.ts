import { checkoutAttemptSchema } from '@magic/contracts';
export type { CheckoutAttempt } from '@magic/contracts';
export function readAttempt(storage: Pick<Storage, 'getItem'>, key: string) {
  const raw = storage.getItem(key);
  if (!raw) return null;
  try {
    const result = checkoutAttemptSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
