import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { profileSchema } from '@magic/contracts';
import type { Role, Locale } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { IdentityStore } from '../application/identity.store';
import { canDemote, hasPermission } from '../domain/permissions';

@Injectable()
export class PrismaIdentityStore extends IdentityStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async updateLocale(id: string, locale: Locale) {
    return profileSchema.parse(await this.db.customer.update({ where: { id }, data: { locale } }));
  }
  async changeRole(actorId: string, targetId: string, role: Role) {
    return this.db.$transaction(async (tx) => {
      // Serialize privilege mutations, including bootstrap, to protect the last superadmin.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(713821)`;
      const actor = await tx.customer.findUnique({ where: { id: actorId } });
      if (!actor || actor.disabled || !hasPermission(actor.role, 'roles:manage'))
        throw new ForbiddenException();
      const target = await tx.customer.findUnique({ where: { id: targetId } });
      if (!target) throw new NotFoundException();
      if (role !== 'customer' && (target.disabled || !target.verifiedAt))
        throw new ConflictException('INACTIVE_ACCOUNT');
      const count = await tx.customer.count({ where: { role: 'superadmin', disabled: false } });
      if (!canDemote(target.role, role, count)) throw new ConflictException('LAST_SUPERADMIN');
      const updated = await tx.customer.update({ where: { id: targetId }, data: { role } });
      await tx.roleAudit.create({
        data: { actorId: actor.id, targetId, previousRole: target.role, nextRole: role },
      });
      return profileSchema.parse(updated);
    });
  }
  async bootstrapSuperadmin(email: string) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(713821)`;
      if (await tx.customer.count({ where: { role: 'superadmin', disabled: false } }))
        throw new ConflictException('ALREADY_BOOTSTRAPPED');
      const profile = await tx.customer.findUnique({ where: { email } });
      if (!profile || profile.disabled || !profile.verifiedAt)
        throw new ConflictException('VERIFIED_ACCOUNT_REQUIRED');
      const updated = await tx.customer.update({
        where: { id: profile.id },
        data: { role: 'superadmin' },
      });
      await tx.roleAudit.create({
        data: {
          actorId: 'bootstrap',
          targetId: profile.id,
          previousRole: profile.role,
          nextRole: 'superadmin',
        },
      });
      return profileSchema.parse(updated);
    });
  }
}
