import { checkoutDraftSchema as draftSchema } from '@magic/contracts';
import type { CheckoutFields } from './checkout.store';
export function readDraft(storage: Storage, owner: string): CheckoutFields | null {
  const raw = storage.getItem(`magic-draft-${owner}`);
  if (!raw) return null;
  try {
    const value = draftSchema.safeParse(JSON.parse(raw));
    return value.success ? value.data : null;
  } catch {
    return null;
  }
}
export function writeDraft(storage: Storage, owner: string, fields: CheckoutFields) {
  storage.setItem(`magic-draft-${owner}`, JSON.stringify(fields));
}
