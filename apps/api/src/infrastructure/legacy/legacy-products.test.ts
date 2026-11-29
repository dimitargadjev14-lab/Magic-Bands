import { decodeLegacySnapshot, legacyImage, translateLegacy } from './legacy-product';
import { importProducts, assertLocalImportTarget } from './import-products';
import { imageId } from '../../../../../test/fixtures/product';
function snapshot(rows: Record<string, unknown>[]) {
  return {
    documents: rows.map((row) => ({
      name: 'projects/magic-bands/databases/(default)/documents/products/' + row.id,
      fields: Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
          key,
          value === null
            ? { nullValue: null }
            : typeof value === 'boolean'
              ? { booleanValue: value }
              : typeof value === 'string'
                ? { stringValue: value }
                : Number.isInteger(value)
                  ? { integerValue: String(value) }
                  : { doubleValue: value },
        ]),
      ),
    })),
  };
}
const row = { id: 1, name: 'Лилава', kind: 'Цветна гривна', price: 1.23, stock: 1 };
test('legacy export validates source IDs and translates without converting missing stock into availability', () => {
  const rows = decodeLegacySnapshot(
    snapshot([
      row,
      { ...row, id: 2, stock: null, category: 'Лилави', image: '', custom: false },
      {
        ...row,
        id: 3,
        name: 'Персонализирана гривна',
        kind: 'Избери цветове и брой ластици',
        price: null,
        stock: null,
        custom: true,
      },
      { ...row, id: 4, kind: 'Аксесоар' },
      { ...row, id: 5, name: 'Непознат модел' },
    ]),
  );
  expect(rows[0]?.product).toMatchObject({
    active: true,
    names: { bg: 'Лилава', en: 'Purple' },
    variants: [{ priceCents: 123, stock: 1, fulfillment: 'stock' }],
  });
  expect(rows[1]?.product.active).toBe(false);
  expect(rows[1]?.product.variants[0]?.stock).toBeNull();
  expect(rows[2]?.product.variants[0]?.priceCents).toBeNull();
  expect(rows[3]?.product.category.en).toBe('Accessory');
  expect(rows[4]?.product.active).toBe(false);
  expect(translateLegacy('Тъмно синьо % (40 л.)')).toBe('Dark blue % (40 bands)');
  expect(() => decodeLegacySnapshot({ ...snapshot([row]), nextPageToken: 'next' })).toThrow(
    'Incomplete',
  );
  expect(() => decodeLegacySnapshot(snapshot([row, row]))).toThrow('Duplicate');
  const bad = snapshot([row]);
  if (bad.documents[0]) bad.documents[0].name = bad.documents[0].name.replace('/1', '/2');
  expect(() => decodeLegacySnapshot(bad)).toThrow('mismatch');
  expect(() => decodeLegacySnapshot(snapshot([{ ...row, price: -1 }]))).toThrow();
});
test('embedded images are bounded and strictly typed', () => {
  expect(legacyImage('data:image/jpeg;base64,aGk=')).toEqual({
    buffer: Buffer.from('hi'),
    mimetype: 'image/jpeg',
  });
  for (const value of ['', 'data:image/svg+xml;base64,aGk=', 'https://external.example/image'])
    expect(() => legacyImage(value)).toThrow('Invalid');
  expect(() =>
    legacyImage('data:image/png;base64,' + Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64')),
  ).toThrow('too large');
});
test('dry-run validates everything without writes; repeated import skips existing legacy IDs', async () => {
  const data = snapshot([
    row,
    { ...row, id: 2, stock: null, image: 'data:image/jpeg;base64,aGk=' },
    { ...row, id: 3, stock: null, custom: true, price: null },
  ]);
  const port = {
    exists: jest.fn().mockResolvedValue(false),
    upload: jest.fn().mockResolvedValue({ id: imageId }),
    save: jest.fn().mockResolvedValue({}),
  };
  expect(await importProducts(data, port, false)).toMatchObject({
    exported: 3,
    published: 1,
    drafts: 2,
    custom: 1,
    images: 1,
    created: 0,
    apply: false,
  });
  expect(port.save).not.toHaveBeenCalled();
  expect(port.upload).not.toHaveBeenCalled();
  expect(await importProducts(data, port, true)).toMatchObject({ created: 3, skipped: 0 });
  expect(port.upload).toHaveBeenCalledTimes(1);
  expect(port.save.mock.calls[1]?.[0].images).toEqual([imageId]);
  port.exists.mockResolvedValue(true);
  expect(await importProducts(data, port, true)).toMatchObject({ created: 0, skipped: 3 });
  expect(port.save).toHaveBeenCalledTimes(3);
});
test('legacy imports cannot target test or remote/production databases', () => {
  assertLocalImportTarget('postgresql://magic@localhost/magic_bands');
  for (const url of [
    '',
    'postgresql://magic@remote/magic_bands',
    'postgresql://magic@localhost/magic_bands_test',
  ])
    expect(() => assertLocalImportTarget(url)).toThrow();
});
