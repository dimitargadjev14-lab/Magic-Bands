import { Inject, Injectable } from '@nestjs/common';
import { gridSchemas } from '@magic/contracts';
import type { GridKind, GridQuery, Role } from '@magic/contracts';
import type { Prisma } from '@prisma/client';
import { DatabaseService } from '../../../infrastructure/database.service';
import {
  mapManagedProduct,
  productRelations,
} from '../../product-management/infrastructure/managed-product.mapper';
import { GridStore } from '../application/grid.store';
@Injectable()
export class PrismaGridStore extends GridStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  read(kind: GridKind, query: GridQuery) {
    return this.db.$transaction(
      async (tx) => {
        if (kind === 'products') return this.products(tx, query);
        if (kind === 'accounts') return this.accounts(tx, query);
        return this.audit(tx, query);
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  private async products(tx: Prisma.TransactionClient, q: GridQuery) {
    const contains = { contains: q.search, mode: 'insensitive' as const };
    const where = {
      ...(q.filter === 'all' ? {} : { active: q.filter === 'published' }),
      OR: [
        { name: contains },
        { translations: { some: { name: contains } } },
        { variants: { some: { sku: contains } } },
      ],
    };
    const rows = await tx.product.findMany({
      where,
      include: productRelations,
      skip: (q.page - 1) * q.size,
      take: q.size,
      orderBy: [{ name: q.direction }, { id: q.direction }],
    });
    return gridSchemas.products.parse({
      items: rows.map(mapManagedProduct),
      total: await tx.product.count({ where }),
      page: q.page,
    });
  }
  private async accounts(tx: Prisma.TransactionClient, q: GridQuery) {
    const where = {
      email: { contains: q.search, mode: 'insensitive' as const },
      ...(q.filter === 'all' ? {} : { role: q.filter as Role }),
    };
    const rows = await tx.customer.findMany({
      where,
      skip: (q.page - 1) * q.size,
      take: q.size,
      orderBy: [{ email: q.direction }, { id: q.direction }],
      select: { id: true, email: true, locale: true, role: true, disabled: true, verifiedAt: true },
    });
    return gridSchemas.accounts.parse({
      items: rows.map(({ verifiedAt, ...row }) => ({ ...row, verified: Boolean(verifiedAt) })),
      total: await tx.customer.count({ where }),
      page: q.page,
    });
  }
  private async audit(tx: Prisma.TransactionClient, q: GridQuery) {
    const matches = await tx.customer.findMany({
      where: { email: { contains: q.search, mode: 'insensitive' } },
      select: { id: true },
    });
    const ids = matches.map((row) => row.id);
    const where = {
      ...(q.filter === 'all' ? {} : { nextRole: q.filter as Role }),
      OR: [
        { actorId: { in: ids } },
        { targetId: { in: ids } },
        { actorId: { contains: q.search, mode: 'insensitive' as const } },
      ],
    };
    const rows = await tx.roleAudit.findMany({
      where,
      skip: (q.page - 1) * q.size,
      take: q.size,
      orderBy: [{ createdAt: q.direction }, { id: q.direction }],
    });
    const accounts = await tx.customer.findMany({
      where: {
        id: {
          in: rows.flatMap((row) => [row.actorId, row.targetId]).filter((id) => id !== 'bootstrap'),
        },
      },
      select: { id: true, email: true },
    });
    const names = new Map(accounts.map((row) => [row.id, row.email]));
    return gridSchemas.audit.parse({
      items: rows.map((row) => ({
        ...row,
        actor: names.get(row.actorId) ?? row.actorId,
        target: names.get(row.targetId) ?? row.targetId,
        createdAt: row.createdAt.toISOString(),
      })),
      total: await tx.roleAudit.count({ where }),
      page: q.page,
    });
  }
}
