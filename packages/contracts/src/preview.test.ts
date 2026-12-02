import { previewEmailAllowed } from './index';
test('preview email matching is exact, case-insensitive and closed without configuration', () => {
  expect(
    previewEmailAllowed(' Owner@example.test ', ' owner@example.test, second@example.test, '),
  ).toBe(true);
  expect(previewEmailAllowed('SECOND@example.test', 'owner@example.test,second@example.test')).toBe(
    true,
  );
  for (const value of [undefined, null, 2, '', 'other@example.test', 'owner@example.test.evil'])
    expect(previewEmailAllowed(value, 'owner@example.test')).toBe(false);
  expect(previewEmailAllowed('owner@example.test', undefined)).toBe(false);
});
