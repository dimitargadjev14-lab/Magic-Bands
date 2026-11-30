import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { SessionService } from './application/session.service';
import { SessionStore, PasswordCodec, IdentityMailer } from './application/session.store';
import { SessionController } from './api/session.controller';
import { AuthGuard } from './api/auth.guard';
import { OriginGuard } from './api/origin.guard';
import { sessionCookie } from './api/session-cookie';
import { tokenDigest } from './application/session-token';

const account = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'a@example.test',
  role: 'customer',
  locale: 'bg',
  passwordHash: 'hash',
  verifiedAt: new Date(),
  disabled: false,
};
class Store extends SessionStore {
  createAccount = jest.fn().mockResolvedValue(true);
  findAccount = jest.fn().mockResolvedValue(account);
  createSession = jest.fn();
  resolveSession = jest.fn().mockResolvedValue(account);
  revokeSession = jest.fn();
  issueChallenge = jest.fn().mockResolvedValue(true);
  consumeChallenge = jest.fn();
}
class Passwords extends PasswordCodec {
  hash = jest.fn().mockResolvedValue('hash');
  verify = jest.fn().mockResolvedValue(true);
}
class Mailer extends IdentityMailer {
  send = jest.fn();
}
function setup() {
  const store = new Store();
  const passwords = new Passwords();
  const mailer = new Mailer();
  const service = new SessionService(store, passwords, mailer);
  return { store, passwords, mailer, service, controller: new SessionController(service) };
}
const context = (request: unknown) =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as ExecutionContext;
test('registration and generic link requests avoid creating duplicate identities', async () => {
  const { store, mailer, service } = setup();
  await service.register(account.email, 'long password', 'bg');
  expect(store.createAccount).toHaveBeenCalledWith(account.email, 'hash', 'bg');
  expect(mailer.send).toHaveBeenCalledWith(
    account.email,
    'verify',
    expect.stringMatching(/^[a-f0-9]{64}$/),
    'bg',
  );
  store.createAccount.mockResolvedValueOnce(false);
  await service.register(account.email, 'other password', 'en');
  expect(mailer.send).toHaveBeenCalledTimes(1);
  store.issueChallenge.mockResolvedValueOnce(false);
  await service.requestLink('missing@example.test', 'reset', 'en');
  expect(mailer.send).toHaveBeenCalledTimes(1);
});
test('login rejects invalid, unverified and disabled accounts; session cookie never stores password or role', async () => {
  const { service, store, passwords } = setup();
  passwords.verify.mockResolvedValueOnce(false);
  await expect(service.login(account.email, 'wrong')).rejects.toThrow('Unauthorized');
  store.findAccount.mockResolvedValueOnce(null);
  await expect(service.login(account.email, 'wrong')).rejects.toThrow();
  store.findAccount.mockResolvedValueOnce({ ...account, verifiedAt: null });
  await expect(service.login(account.email, 'password')).rejects.toThrow();
  store.findAccount.mockResolvedValueOnce({ ...account, disabled: true });
  await expect(service.login(account.email, 'password')).rejects.toThrow();
  expect(store.createSession).not.toHaveBeenCalled();
  const token = await service.login(account.email, 'password');
  expect(store.createSession).toHaveBeenCalledWith(account, tokenDigest(token), expect.any(Date));
  for (const cookie of [undefined, '', 'magic_session=bad'])
    await expect(service.authenticate(cookie)).rejects.toThrow();
  const request = {
    headers: { cookie: `other=1; magic_session=${token}; lang=en` },
    profile: undefined,
  };
  await expect(new AuthGuard(service).canActivate(context(request))).resolves.toBe(true);
  expect(request.profile).toEqual(account);
  store.resolveSession.mockResolvedValueOnce(null);
  await expect(service.authenticate(`magic_session=${token}`)).rejects.toThrow();
  await service.logout(undefined);
  expect(store.revokeSession).not.toHaveBeenCalled();
  await service.logout(`magic_session=${token}`);
  expect(store.revokeSession).toHaveBeenCalledWith(tokenDigest(token));
  await service.verify(token);
  expect(store.consumeChallenge).toHaveBeenCalledWith(
    tokenDigest(token),
    'verify',
    expect.any(Date),
  );
  await service.reset(token, 'new password');
  expect(store.consumeChallenge).toHaveBeenCalledWith(
    tokenDigest(token),
    'reset',
    expect.any(Date),
    'hash',
  );
});
test('controllers validate strict input, set secure cookies and return no tokens', async () => {
  const { controller } = setup();
  const response = { setHeader: jest.fn() };
  await expect(controller.register({ email: 'bad' })).rejects.toThrow();
  await expect(
    controller.register({
      email: account.email,
      password: 'long password',
      locale: 'bg',
      role: 'superadmin',
    }),
  ).rejects.toThrow();
  await expect(
    controller.register({ email: ' A@example.test ', password: 'long password', locale: 'bg' }),
  ).resolves.toEqual({ ok: true });
  await expect(
    controller.login({ email: account.email, password: 'long password' }, response),
  ).resolves.toEqual({ ok: true });
  expect(response.setHeader).toHaveBeenCalledWith(
    'Set-Cookie',
    expect.stringContaining('HttpOnly; SameSite=Lax'),
  );
  await controller.logout(undefined, response);
  expect(response.setHeader).toHaveBeenCalledWith(
    'Set-Cookie',
    expect.stringContaining('Max-Age=0'),
  );
  await controller.requestVerification({ email: account.email, locale: 'bg' });
  await controller.requestReset({ email: account.email, locale: 'en' });
  await controller.verify({ token: 'a'.repeat(64) });
  await controller.reset({ token: 'b'.repeat(64), password: 'long password' });
  process.env.APP_ENV = 'production';
  expect(sessionCookie('token', true)).toContain('; Secure');
  process.env.APP_ENV = 'staging';
  expect(sessionCookie('token', true)).toContain('; Secure');
  delete process.env.APP_ENV;
  expect(sessionCookie('', false)).not.toContain('Secure');
});
test('Origin guard rejects cross-site and missing-origin writes and allows safe reads', () => {
  const guard = new OriginGuard();
  delete process.env.WEB_ORIGIN;
  expect(guard.canActivate(context({ method: 'GET', headers: {} }))).toBe(true);
  expect(
    guard.canActivate(context({ method: 'POST', headers: { origin: 'http://localhost:3100' } })),
  ).toBe(true);
  expect(() => guard.canActivate(context({ method: 'POST', headers: {} }))).toThrow();
  process.env.WEB_ORIGIN = 'https://shop.example';
  expect(
    guard.canActivate(context({ method: 'PATCH', headers: { origin: 'https://shop.example' } })),
  ).toBe(true);
  expect(() =>
    guard.canActivate(context({ method: 'POST', headers: { origin: 'https://evil.example' } })),
  ).toThrow();
  delete process.env.WEB_ORIGIN;
});
