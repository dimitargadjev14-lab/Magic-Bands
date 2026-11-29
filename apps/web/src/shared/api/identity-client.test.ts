/** @jest-environment jsdom */
import { createIdentityClient } from './identity-client';
const profile = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'a@example.test',
  role: 'customer',
  locale: 'bg',
};
afterEach(() => {
  delete process.env.NEXT_PUBLIC_API_URL;
});
test('uses cookie credentials, validates profiles, maps anonymous GET and rejects failed writes', async () => {
  const transport = jest
    .fn()
    .mockResolvedValue({ ok: true, status: 200, json: async () => profile });
  globalThis.fetch = transport;
  const client = createIdentityClient();
  await expect(client.profile()).resolves.toEqual(profile);
  expect(transport).toHaveBeenCalledWith(
    'http://localhost:4100/identity/me',
    expect.objectContaining({ credentials: 'include', method: 'GET', body: undefined }),
  );
  transport.mockResolvedValueOnce({ status: 401 });
  await expect(client.profile()).resolves.toBeNull();
  transport.mockResolvedValueOnce({ status: 503, ok: false });
  await expect(client.profile()).rejects.toThrow('AUTH_FAILED');
  process.env.NEXT_PUBLIC_API_URL = 'https://api.example';
  await client.login('a@example.test', 'password');
  await client.register('a@example.test', 'password', 'bg');
  await client.reset('a@example.test', 'en');
  await client.resend('a@example.test', 'bg');
  await client.verify('token');
  await client.newPassword('token', 'password');
  await client.logout();
  expect(transport).toHaveBeenCalledWith(
    'https://api.example/auth/login',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'a@example.test', password: 'password' }),
    }),
  );
  transport.mockResolvedValueOnce({ status: 401, ok: false });
  await expect(client.login('a', 'b')).rejects.toThrow();
});
