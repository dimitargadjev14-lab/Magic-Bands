import 'reflect-metadata';
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { DatabaseService } from '../database.service';
import { PrismaProductStore } from '../../modules/product-management/infrastructure/prisma-product.store';
import { MediaService } from '../../modules/media/application/media.service';
import { S3MediaStore } from '../../modules/media/infrastructure/s3-media.store';
import { SharpImageProcessor } from '../../modules/media/infrastructure/sharp-image.processor';
import { assertLocalImportTarget, importProducts } from './import-products';
export async function runImport() {
  assertLocalImportTarget(process.env.DATABASE_URL ?? '');
  const file = process.env.LEGACY_EXPORT_FILE;
  if (!file) throw new Error('LEGACY_EXPORT_FILE required');
  const snapshot: unknown = JSON.parse(await readFile(file, 'utf8'));
  const db = new DatabaseService();
  try {
    const products = new PrismaProductStore(db);
    const media = new MediaService(new S3MediaStore(db), new SharpImageProcessor());
    const report = await importProducts(
      snapshot,
      {
        exists: async (legacyId) => Boolean(await db.product.findUnique({ where: { legacyId } })),
        upload: (file) => media.upload(file),
        save: (product, legacyId) => products.save(product, undefined, legacyId),
      },
      process.env.APPLY_LEGACY_IMPORT === 'yes',
    );
    process.stdout.write(JSON.stringify(report) + '\n');
  } finally {
    await db.$disconnect();
  }
}
void runImport().catch(() => {
  console.error('Legacy import failed. Check the export, local database and media service.');
  process.exitCode = 1;
});
