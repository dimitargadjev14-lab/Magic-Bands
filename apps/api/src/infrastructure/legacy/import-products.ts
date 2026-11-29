import type { ProductInput } from '@magic/contracts';
import { decodeLegacySnapshot, legacyImage } from './legacy-product';
type ImportPort = {
  exists: (id: string) => Promise<boolean>;
  upload: (file: { buffer: Buffer; mimetype: string }) => Promise<{ id: string }>;
  save: (product: ProductInput, legacyId: string) => Promise<unknown>;
};
export async function importProducts(snapshot: unknown, port: ImportPort, apply: boolean) {
  const rows = decodeLegacySnapshot(snapshot);
  const files = rows.map((row) => (row.image ? legacyImage(row.image) : null));
  const report = {
    exported: rows.length,
    published: rows.filter((row) => row.product.active).length,
    drafts: rows.filter((row) => !row.product.active).length,
    custom: rows.filter((row) => row.custom).length,
    images: files.filter(Boolean).length,
    created: 0,
    skipped: 0,
    apply,
  };
  for (const [index, row] of rows.entries()) {
    if (await port.exists(row.legacyId)) {
      report.skipped++;
      continue;
    }
    if (!apply) continue;
    const file = files[index];
    if (file) row.product.images = [(await port.upload(file)).id];
    await port.save(row.product, row.legacyId);
    report.created++;
  }
  return report;
}
export function assertLocalImportTarget(url: string) {
  const target = new URL(url);
  if (!['localhost', '127.0.0.1'].includes(target.hostname) || target.pathname !== '/magic_bands')
    throw new Error('Legacy import is restricted to the local development database');
}
