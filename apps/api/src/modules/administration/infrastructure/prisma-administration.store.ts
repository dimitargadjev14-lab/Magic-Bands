import { Inject, Injectable } from '@nestjs/common';
import {
  accountListSchema,
  adminOverviewSchema,
  roleAuditSchema,
  storeSettingsSchema,
} from '@magic/contracts';
import type { StoreSettings } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { AdministrationStore } from '../application/administration.store';

@Injectable()
export class PrismaAdministrationStore extends AdministrationStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async overview() {
    const [products, activeProducts] = await this.db.$transaction([
      this.db.product.count(),
      this.db.product.count({ where: { active: true } }),
    ]);
    return adminOverviewSchema.parse({ products, activeProducts });
  }
  async accounts(search: string, page: number) {
    const where = { email: { contains: search, mode: 'insensitive' as const } };
    const [rows, total] = await this.db.$transaction([
      this.db.customer.findMany({
        where,
        skip: (page - 1) * 20,
        take: 20,
        orderBy: [{ email: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          email: true,
          role: true,
          locale: true,
          verifiedAt: true,
          disabled: true,
        },
      }),
      this.db.customer.count({ where }),
    ]);
    return accountListSchema.parse({
      items: rows.map(({ verifiedAt, ...row }) => ({ ...row, verified: Boolean(verifiedAt) })),
      total,
      page,
    });
  }
  async audit() {
    const rows = await this.db.roleAudit.findMany({
      take: 20,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const ids = [...new Set(rows.flatMap((row) => [row.actorId, row.targetId]))].filter(
      (id) => id !== 'bootstrap',
    );
    const accounts = await this.db.customer.findMany({
      where: { id: { in: ids } },
      select: { id: true, email: true },
    });
    const names = new Map(accounts.map((row) => [row.id, row.email]));
    return roleAuditSchema.parse(
      rows.map((row) => ({
        ...row,
        actor: names.get(row.actorId) ?? row.actorId,
        target: names.get(row.targetId) ?? row.targetId,
        createdAt: row.createdAt.toISOString(),
      })),
    );
  }
  async settings() {
    const row = await this.db.storeSettings.findUnique({ where: { id: 1 } });
    return storeSettingsSchema.parse({ contactEmail: row?.contactEmail ?? null });
  }
  async updateSettings(settings: StoreSettings) {
    const row = await this.db.storeSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...settings },
      update: settings,
    });
    return storeSettingsSchema.parse({ contactEmail: row.contactEmail });
  }
}
