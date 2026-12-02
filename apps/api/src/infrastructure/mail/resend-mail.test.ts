import { resendMail } from './resend-mail';
import { deliverMail } from './deliver-mail';
const original = { ...process.env };
const originalFetch = globalThis.fetch;
const transport = jest.fn();
const message = { to: 'recipient@example.test', subject: 'Subject', text: 'Private body' };
beforeEach(() => {
  process.env.APP_ENV = 'staging';
  process.env.RESEND_API_KEY = 'test-secret-never-sent';
  process.env.MAIL_FROM = 'Good Little Things <hello@example.test>';
  process.env.MAIL_REPLY_TO = 'hello@example.test';
  globalThis.fetch = transport;
  transport.mockReset().mockResolvedValue({ ok: true, json: async () => ({ id: 'mail-id' }) });
});
afterEach(() => {
  process.env = { ...original };
  globalThis.fetch = originalFetch;
});
test('provider wiring uses HTTPS with bounded timeout, stable key, sender and reply-to', async () => {
  process.env.MAIL_MODE = 'resend';
  await deliverMail({ ...message, messageId: '<order-event@example.test>' });
  const [url, init] = transport.mock.calls[0];
  expect(url).toBe('https://api.resend.com/emails');
  expect(init).toMatchObject({
    method: 'POST',
    redirect: 'error',
    signal: expect.any(AbortSignal),
    headers: { Authorization: 'Bearer test-secret-never-sent', 'Content-Type': 'application/json' },
  });
  expect(JSON.parse(init.body)).toEqual({
    from: process.env.MAIL_FROM,
    to: [message.to],
    reply_to: 'hello@example.test',
    subject: message.subject,
    text: message.text,
    headers: { 'Message-ID': '<order-event@example.test>' },
  });
  await deliverMail({ ...message, messageId: '<order-event@example.test>' });
  expect(transport.mock.calls[1][1].headers['Idempotency-Key']).toBe(
    init.headers['Idempotency-Key'],
  );
  await deliverMail({ ...message, messageId: '<different-event@example.test>' });
  expect(transport.mock.calls[2][1].headers['Idempotency-Key']).not.toBe(
    init.headers['Idempotency-Key'],
  );
});
test('identity messages deduplicate exact retries without exposing reset tokens in keys', async () => {
  delete process.env.MAIL_REPLY_TO;
  await resendMail(message);
  await resendMail(message);
  const key = transport.mock.calls[0][1].headers['Idempotency-Key'];
  expect(key).toMatch(/^store-mail\/[a-f0-9]{64}$/);
  expect(transport.mock.calls[1][1].headers['Idempotency-Key']).toBe(key);
  expect(JSON.parse(transport.mock.calls[0][1].body)).not.toHaveProperty('headers');
  expect(JSON.parse(transport.mock.calls[0][1].body)).not.toHaveProperty('reply_to');
  await resendMail({ ...message, text: 'New token' });
  expect(transport.mock.calls[2][1].headers['Idempotency-Key']).not.toBe(key);
});
test.each([undefined, 'test', 'development'])(
  'real sending is forbidden in environment %s',
  async (value) => {
    if (value) process.env.APP_ENV = value;
    else delete process.env.APP_ENV;
    await expect(resendMail(message)).rejects.toThrow('MAIL_CONFIGURATION_INVALID');
    expect(transport).not.toHaveBeenCalled();
  },
);
test('missing credentials or sender fail without a request; production is supported', async () => {
  delete process.env.RESEND_API_KEY;
  await expect(resendMail(message)).rejects.toThrow('MAIL_CONFIGURATION_INVALID');
  process.env.RESEND_API_KEY = 'test';
  delete process.env.MAIL_FROM;
  await expect(resendMail(message)).rejects.toThrow('MAIL_CONFIGURATION_INVALID');
  expect(transport).not.toHaveBeenCalled();
  process.env.MAIL_FROM = 'sender@example.test';
  process.env.APP_ENV = 'production';
  await resendMail(message);
  expect(transport).toHaveBeenCalledTimes(1);
});
test.each([null, 'bad', {}, { id: null }, { id: '' }])(
  'malformed provider success %p is not treated as delivered',
  async (result) => {
    transport.mockResolvedValueOnce({ ok: true, json: async () => result });
    await expect(resendMail(message)).rejects.toThrow('MAIL_UNAVAILABLE');
  },
);
test('rejects rate limits and provider failures without leaking private content or retrying internally', async () => {
  transport.mockResolvedValueOnce({ ok: false, status: 429 });
  await expect(resendMail(message)).rejects.toThrow('MAIL_UNAVAILABLE');
  transport.mockRejectedValueOnce(new Error('private token and email'));
  await expect(resendMail(message)).rejects.toThrow('MAIL_UNAVAILABLE');
  transport.mockResolvedValueOnce({
    ok: true,
    json: async () => {
      throw new Error('private invalid body');
    },
  });
  await expect(resendMail(message)).rejects.toThrow('MAIL_UNAVAILABLE');
  expect(transport).toHaveBeenCalledTimes(3);
});
