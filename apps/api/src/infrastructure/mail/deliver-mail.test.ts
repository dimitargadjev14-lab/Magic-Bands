import { createTransport } from 'nodemailer';
import { deliverMail } from './deliver-mail';
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
});
test('local capture and configured sender/reply-to share a bounded transport that always closes', async () => {
  const transport = { sendMail: jest.fn().mockResolvedValue(undefined), close: jest.fn() };
  jest.mocked(createTransport).mockReturnValue(transport as never);
  delete process.env.SMTP_URL;
  delete process.env.MAIL_FROM;
  delete process.env.MAIL_REPLY_TO;
  const message = { to: 'recipient@example.test', subject: 'Subject', text: 'Body' };
  await deliverMail(message);
  expect(createTransport).toHaveBeenLastCalledWith({
    url: 'smtp://127.0.0.1:1025',
    connectionTimeout: 10000,
    socketTimeout: 20000,
  });
  expect(transport.sendMail).toHaveBeenLastCalledWith({
    ...message,
    from: 'Magic Bands <no-reply@magic.test>',
    replyTo: undefined,
  });
  process.env.SMTP_URL = 'smtps://mail.example.test';
  process.env.MAIL_FROM = 'Store <hello@example.test>';
  process.env.MAIL_REPLY_TO = 'hello@example.test';
  await deliverMail({ ...message, messageId: '<event@example.test>' });
  expect(transport.sendMail).toHaveBeenLastCalledWith({
    ...message,
    messageId: '<event@example.test>',
    from: process.env.MAIL_FROM,
    replyTo: 'hello@example.test',
  });
  transport.sendMail.mockRejectedValueOnce(new Error('offline'));
  await expect(deliverMail(message)).rejects.toThrow('offline');
  expect(transport.close).toHaveBeenCalledTimes(3);
});
