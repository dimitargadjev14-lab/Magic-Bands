import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PreviewGuard } from './preview.guard';
import { IdentityModule } from '../identity.module';
import type { SessionFacade } from '../application/session.facade';
const original = { ...process.env };
const authenticate = jest.fn();
const guard = new PreviewGuard({ authenticate } as unknown as SessionFacade);
const context = (method: string, path: string, body?: unknown) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ method, path, body, headers: { cookie: 'magic_session=test' } }),
    }),
  }) as ExecutionContext;
beforeEach(() => {
  process.env.STAGING_ACCESS_MODE = 'accounts';
  process.env.PREVIEW_EMAILS = 'owner@example.test,second@example.test';
  authenticate.mockReset().mockResolvedValue({ email: 'owner@example.test', role: 'customer' });
});
afterEach(() => {
  process.env = { ...original };
});
test('wired globally and inactive outside account preview', async () => {
  expect(Reflect.getMetadata('providers', IdentityModule)).toContainEqual({
    provide: APP_GUARD,
    useClass: PreviewGuard,
  });
  delete process.env.STAGING_ACCESS_MODE;
  expect(await guard.canActivate(context('GET', '/products'))).toBe(true);
  expect(authenticate).not.toHaveBeenCalled();
});
test('only private health checks and token-based authentication endpoints bypass a session', async () => {
  for (const method of ['GET', 'HEAD'])
    for (const path of ['/health/live', '/health/ready'])
      expect(await guard.canActivate(context(method, path))).toBe(true);
  for (const path of ['/auth/reset', '/auth/verify', '/auth/logout'])
    expect(await guard.canActivate(context('POST', path))).toBe(true);
  expect(authenticate).not.toHaveBeenCalled();
  await guard.canActivate(context('GET', '/auth/reset'));
  await guard.canActivate(context('POST', '/health/live'));
  expect(authenticate).toHaveBeenCalledTimes(2);
});
test('only allowlisted emails can start login/recovery; registration stays protected', async () => {
  for (const path of ['/auth/login', '/auth/request-reset', '/auth/request-verification']) {
    expect(await guard.canActivate(context('POST', path, { email: 'SECOND@example.test' }))).toBe(
      true,
    );
    await expect(
      guard.canActivate(context('POST', path, { email: 'outsider@example.test' })),
    ).rejects.toThrow(UnauthorizedException);
  }
  await expect(guard.canActivate(context('POST', '/auth/login'))).rejects.toThrow();
  expect(authenticate).not.toHaveBeenCalled();
  authenticate.mockRejectedValueOnce(new UnauthorizedException());
  await expect(guard.canActivate(context('POST', '/auth/register'))).rejects.toThrow();
});
test('every protected endpoint resolves the live session and checks email regardless of role', async () => {
  for (const path of ['/products', '/media/id', '/admin/grid/orders']) {
    expect(await guard.canActivate(context('GET', path))).toBe(true);
    expect(authenticate).toHaveBeenLastCalledWith('magic_session=test');
  }
  authenticate.mockResolvedValueOnce({ email: 'other@example.test', role: 'superadmin' });
  await expect(guard.canActivate(context('GET', '/products'))).rejects.toThrow(
    UnauthorizedException,
  );
  authenticate.mockRejectedValueOnce(new UnauthorizedException());
  await expect(guard.canActivate(context('GET', '/products'))).rejects.toThrow();
  delete process.env.PREVIEW_EMAILS;
  await expect(guard.canActivate(context('GET', '/products'))).rejects.toThrow();
});
