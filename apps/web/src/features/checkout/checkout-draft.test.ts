/** @jest-environment jsdom */
import { readDraft, writeDraft } from './store/checkout-draft';
import { createCheckoutStore } from './store/checkout.store';
test('drafts retain partial fields in this tab, isolate owners and reject corrupted storage', () => {
  sessionStorage.clear();
  expect(readDraft(sessionStorage, 'one')).toBeNull();
  const fields = { ...createCheckoutStore().getState().fields, name: 'Partial name' };
  writeDraft(sessionStorage, 'one', fields);
  expect(readDraft(sessionStorage, 'one')).toEqual(fields);
  expect(readDraft(sessionStorage, 'two')).toBeNull();
  for (const value of ['invalid json', '{}', JSON.stringify({ ...fields, kind: 'invalid' })]) {
    sessionStorage.setItem('magic-draft-one', value);
    expect(readDraft(sessionStorage, 'one')).toBeNull();
  }
});
