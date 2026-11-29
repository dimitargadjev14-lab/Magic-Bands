import type { Role } from '@magic/contracts';

export type Permission = 'catalog:manage' | 'orders:manage' | 'roles:manage' | 'settings:manage';
const permissions: Record<Role, readonly Permission[]> = {
  customer: [],
  admin: ['catalog:manage', 'orders:manage'],
  superadmin: ['catalog:manage', 'orders:manage', 'roles:manage', 'settings:manage'],
};
export function hasPermission(role: Role, permission: Permission) {
  return permissions[role].includes(permission);
}
export function canDemote(role: Role, next: Role, superadminCount: number) {
  return role !== 'superadmin' || next === 'superadmin' || superadminCount > 1;
}
