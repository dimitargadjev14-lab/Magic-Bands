import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IdentityService } from './application/identity.service';
import { IdentityStore } from './application/identity.store';
import { IdentityController } from './api/identity.controller';
import { PermissionGuard } from './api/permission.guard';
import { canDemote, hasPermission } from './domain/permissions';
import { IdentityModule } from './identity.module';

const profile = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'owner@example.test',
  role: 'superadmin' as const,
  locale: 'bg' as const,
};
class Store extends IdentityStore {
  resolve = jest.fn().mockResolvedValue(profile);
  updateLocale = jest.fn().mockResolvedValue({ ...profile, locale: 'en' });
  changeRole = jest.fn().mockResolvedValue({ ...profile, role: 'admin' });
  bootstrapSuperadmin = jest.fn();
}
function setup() {
  const store = new Store();
  return { store, service: new IdentityService(store) };
}
function context(request: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => IdentityController.prototype.changeRole,
  } as unknown as ExecutionContext;
}
test('self-service schema forbids role/identity injection and delegates only validated locale', async () => {
  const { store, service } = setup();
  const controller = new IdentityController(service);
  const request = { headers: {}, profile };
  expect(controller.me(request)).toEqual(profile);
  for (const body of [{ role: 'superadmin' }, { locale: 'en', id: 'other' }, { locale: 'de' }])
    expect(() => controller.update(request, body)).toThrow();
  await expect(controller.update(request, { locale: 'en' })).resolves.toMatchObject({
    locale: 'en',
  });
  expect(store.updateLocale).toHaveBeenCalledWith(profile.id, 'en');
  expect(() => controller.changeRole(request, profile.id, { role: 'unknown' })).toThrow();
  await expect(
    controller.changeRole(request, profile.id, { role: 'admin' }),
  ).resolves.toMatchObject({ role: 'admin' });
  expect(store.changeRole).toHaveBeenCalledWith(profile.id, profile.id, 'admin');
});
test('permission guard fails closed and permission matrix separates staff from role managers', () => {
  const reflector = new Reflector();
  const guard = new PermissionGuard(reflector);
  expect(guard.canActivate(context({ profile }))).toBe(true);
  expect(() => guard.canActivate(context({ profile: { ...profile, role: 'admin' } }))).toThrow();
  expect(() => guard.canActivate(context({}))).toThrow();
  jest.spyOn(reflector, 'get').mockReturnValue(undefined);
  expect(() => guard.canActivate(context({ profile }))).toThrow();
  expect(hasPermission('admin', 'catalog:manage')).toBe(true);
  expect(hasPermission('admin', 'orders:manage')).toBe(true);
  expect(hasPermission('admin', 'settings:manage')).toBe(false);
  expect(hasPermission('customer', 'catalog:manage')).toBe(false);
  expect(canDemote('customer', 'admin', 0)).toBe(true);
  expect(canDemote('superadmin', 'superadmin', 1)).toBe(true);
  expect(canDemote('superadmin', 'admin', 1)).toBe(false);
  expect(canDemote('superadmin', 'customer', 2)).toBe(true);
  expect(Reflect.getMetadata('controllers', IdentityModule)).toContain(IdentityController);
});
