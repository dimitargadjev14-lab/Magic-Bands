import { createTransport } from 'nodemailer';
import { TransactionalIdentityMailer } from './transactional-identity.mailer';
import { bootstrapSuperadmin } from './bootstrap-superadmin';
import type { IdentityStore } from '../application/identity.store';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
afterEach(() => {
  delete process.env.WEB_ORIGIN;
  delete process.env.SMTP_URL;
  delete process.env.MAIL_FROM;
});
test('delivers local BG links and configured English links, closing transport on failure too', async () => {
  const transport = { sendMail: jest.fn().mockResolvedValue(undefined), close: jest.fn() };
  jest.mocked(createTransport).mockReturnValue(transport as never);
  const mailer = new TransactionalIdentityMailer();
  await mailer.send('a@example.test', 'verify', 'abc', 'bg');
  expect(createTransport).toHaveBeenCalledWith({
    url: 'smtp://127.0.0.1:1025',
    connectionTimeout: 10000,
    socketTimeout: 20000,
  });
  expect(transport.sendMail).toHaveBeenCalledWith(
    expect.objectContaining({
      text: expect.stringContaining('http://localhost:3100/account?mode=verify&token=abc'),
    }),
  );
  process.env.SMTP_URL = 'smtps://mail.example';
  process.env.WEB_ORIGIN = 'https://shop.example';
  process.env.MAIL_FROM = 'store@example.test';
  await mailer.send('a@example.test', 'reset', 'xyz', 'en');
  expect(transport.sendMail).toHaveBeenCalledWith(
    expect.objectContaining({
      from: 'store@example.test',
      text: expect.stringContaining('https://shop.example/account?mode=reset&token=xyz'),
    }),
  );
  transport.sendMail.mockRejectedValueOnce(new Error('SMTP credentials secret'));
  await expect(mailer.send('a@example.test', 'reset', 'xyz', 'en')).rejects.toThrow(
    'MAIL_UNAVAILABLE',
  );
  expect(transport.close).toHaveBeenCalledTimes(3);
});
test('bootstrap normalizes an explicit email and does not provision arbitrary identities', async () => {
  const store = {
    bootstrapSuperadmin: jest.fn().mockResolvedValue('done'),
  } as unknown as IdentityStore;
  await expect(bootstrapSuperadmin(store, '')).rejects.toThrow();
  await expect(bootstrapSuperadmin(store, ' Owner@example.test ')).resolves.toBe('done');
  expect(store.bootstrapSuperadmin).toHaveBeenCalledWith('owner@example.test');
});
