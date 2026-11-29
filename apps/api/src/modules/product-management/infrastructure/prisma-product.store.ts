import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { customStartingPriceCents } from '@magic/contracts';
import type { ProductInput } from '@magic/contracts';
import { Prisma } from '@prisma/client';
import { DatabaseService } from '../../../infrastructure/database.service';
import { ProductStore } from '../application/product.store';
import { mapManagedProduct, productRelations } from './managed-product.mapper';
@Injectable()
export class PrismaProductStore extends ProductStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async list() {
    const rows = await this.db.product.findMany({
      orderBy: { name: 'asc' },
      include: productRelations,
      take: 500,
    });
    return rows.map(mapManagedProduct);
  }
  async detail(id: string) {
    const row = await this.db.product.findFirst({
      where: { id, active: true },
      include: productRelations,
    });
    if (!row) throw new NotFoundException();
    return mapManagedProduct(row);
  }
  async save(input: ProductInput, target?: { id: string; revision: number }, legacyId?: string) {
    try {
      return await this.db.$transaction(async (tx) => {
        if (
          (await tx.productMedia.count({ where: { id: { in: input.images } } })) !==
          new Set(input.images).size
        )
          throw new BadRequestException('UNKNOWN_IMAGE');
        const data = {
          name: input.names.bg,
          priceCents: input.customizable
            ? customStartingPriceCents
            : Math.min(...input.variants.map((v) => v.priceCents ?? 0)),
          active: input.active,
          customizable: input.customizable ?? false,
          categoryBg: input.category.bg,
          categoryEn: input.category.en,
          images: input.images,
        };
        const id = target?.id ?? randomUUID();
        if (target) {
          const updated = await tx.product.updateMany({
            where: { id, revision: target.revision },
            data: { ...data, revision: { increment: 1 } },
          });
          if (!updated.count) throw new ConflictException('STALE_PRODUCT');
        } else await tx.product.create({ data: { id, ...data, legacyId } });
        for (const locale of ['bg', 'en'] as const) {
          const text = { name: input.names[locale], description: input.descriptions[locale] };
          await tx.productTranslation.upsert({
            where: { productId_locale: { productId: id, locale } },
            create: { productId: id, locale, ...text },
            update: text,
          });
        }
        await tx.productVariant.updateMany({ where: { productId: id }, data: { active: false } });
        for (const variant of input.variants) {
          const old = await tx.productVariant.findUnique({ where: { sku: variant.sku } });
          if (old && old.productId !== id) throw new ConflictException('SKU_IN_USE');
          const fields = {
            nameBg: variant.names.bg,
            nameEn: variant.names.en,
            priceCents: variant.priceCents,
            fulfillment: variant.fulfillment,
            stock: variant.stock,
            active: true,
          };
          if (old) await tx.productVariant.update({ where: { sku: variant.sku }, data: fields });
          else
            await tx.productVariant.create({
              data: { sku: variant.sku, productId: id, ...fields },
            });
        }
        return mapManagedProduct(
          await tx.product.findUniqueOrThrow({ where: { id }, include: productRelations }),
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('SKU_IN_USE');
      throw error;
    }
  }
  async archive(id: string, revision: number) {
    const result = await this.db.product.updateMany({
      where: { id, revision },
      data: { active: false, revision: { increment: 1 } },
    });
    if (!result.count) throw new ConflictException('STALE_PRODUCT');
  }
}
