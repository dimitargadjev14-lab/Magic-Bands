import { mailBrand } from './mail-brand';
test('email branding defaults locally and supports the configured store name', () => {
  const original = process.env.MAIL_BRAND;
  try {
    delete process.env.MAIL_BRAND;
    expect(mailBrand()).toBe('Magic Bands');
    process.env.MAIL_BRAND = 'Good Little Things';
    expect(mailBrand()).toBe('Good Little Things');
  } finally {
    if (original === undefined) delete process.env.MAIL_BRAND;
    else process.env.MAIL_BRAND = original;
  }
});
