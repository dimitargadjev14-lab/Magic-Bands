import { formatDate, formatMoney } from './format';
test('dates use Sofia time including DST regardless of browser timezone', () => {
  for (const locale of ['bg', 'en'] as const) {
    expect(formatDate('2026-01-15T12:00:00Z', locale)).toBe(
      new Intl.DateTimeFormat(locale, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Europe/Sofia',
      }).format(new Date('2026-01-15T12:00:00Z')),
    );
    const summer = formatDate('2026-07-15T12:00:00Z', locale);
    expect(summer).toMatch(locale === 'bg' ? /15:00/ : /3:00/);
  }
  expect(formatMoney(123450, 'bg')).toContain('1234,50');
  expect(formatMoney(123450, 'en', 'EUR')).toBe('€1,234.50');
});
