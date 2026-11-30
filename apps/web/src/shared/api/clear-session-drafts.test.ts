/** @jest-environment jsdom */
import { clearSessionDrafts } from './clear-session-drafts';
test('explicit logout removes personal drafts without losing guest receipt capabilities', () => {
  sessionStorage.clear();
  sessionStorage.setItem('magic-draft-account', 'personal fields');
  sessionStorage.setItem('magic-checkout-guest', 'receipt key');
  clearSessionDrafts();
  expect(sessionStorage.getItem('magic-draft-account')).toBeNull();
  expect(sessionStorage.getItem('magic-checkout-guest')).toBe('receipt key');
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  sessionStorage.setItem('magic-draft-account', 'fields');
  expect(clearSessionDrafts).not.toThrow();
  jest.restoreAllMocks();
});
