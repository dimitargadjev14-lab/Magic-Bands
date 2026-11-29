import { z } from 'zod';
import { productInputSchema } from '@magic/contracts';
const field = z.union([
  z.object({ stringValue: z.string() }),
  z.object({ integerValue: z.string().regex(/^-?\d+$/) }),
  z.object({ doubleValue: z.number() }),
  z.object({ booleanValue: z.boolean() }),
  z.object({ nullValue: z.null() }),
]);
const snapshotSchema = z.object({
  documents: z.array(
    z.object({
      name: z.string().startsWith('projects/magic-bands/databases/(default)/documents/products/'),
      fields: z.record(field),
    }),
  ),
  nextPageToken: z.string().optional(),
});
const rowSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  kind: z.string(),
  category: z.string().optional(),
  stock: z.number().int().nonnegative().nullable(),
  price: z.number().positive().nullable(),
  custom: z.boolean().optional(),
  image: z.string().optional(),
});
export const legacyTranslations: Record<string, string> = {
  'Смесена(бяло+червено)': 'Mixed (white + red)',
  'Черна(20л)': 'Black (20 bands)',
  'Смесено (светло + розово)': 'Mixed (light + pink)',
  'Смесено (зелено + черно)': 'Mixed (green + black)',
  'Смесено (оранжево + розово)': 'Mixed (orange + pink)',
  'Тъмно синьо': 'Dark blue',
  'Тъмно зелено': 'Dark green',
  'Тъмно лилаво': 'Dark purple',
  'Светло синьо': 'Light blue',
  Лилаво: 'Purple',
  Лилава: 'Purple',
  Синьо: 'Blue',
  Жълто: 'Yellow',
  Червено: 'Red',
  Зелено: 'Green',
  Оранжево: 'Orange',
  Розово: 'Pink',
  Многоцветна: 'Multicolour',
  Кукички: 'Hooks',
  'Специална гривна': 'Special bracelet',
  'Двойна гривна': 'Double bracelet',
  'Тройна гривна': 'Triple bracelet',
  'Персонализирана гривна': 'Custom bracelet',
  '(20 л.)': '(20 bands)',
  '(40 л.)': '(40 bands)',
  Аксесоар: 'Accessory',
  'Цветна гривна': 'Colourful bracelet',
  'Цветна Гривна': 'Colourful bracelet',
  'Гривна от ластици': 'Elastic band bracelet',
  'Моделът е отбелязан на ръка': 'Hand-marked model',
  'Избери цветове и брой ластици': 'Choose colours and number of bands',
  Комбинирана: 'Combined',
  'Лимитирана Серия': 'Limited edition',
  'Смесени цветове': 'Mixed colours',
  'Специални модели': 'Special designs',
  Лилави: 'Purple',
  Гривни: 'Bracelets',
};
export function translateLegacy(value: string) {
  let text = value;
  for (const [bg, en] of Object.entries(legacyTranslations)) text = text.replaceAll(bg, en);
  return text;
}
export function decodeLegacySnapshot(input: unknown) {
  const snapshot = snapshotSchema.parse(input);
  if (snapshot.nextPageToken) throw new Error('Incomplete export: more pages exist');
  const seen = new Set<string>();
  return snapshot.documents.map((document) => {
    const id = document.name.split('/').pop() as string;
    if (seen.has(id)) throw new Error('Duplicate document');
    seen.add(id);
    const raw = Object.fromEntries(
      Object.entries(document.fields).map(([key, value]) => [
        key,
        'integerValue' in value ? Number(value.integerValue) : Object.values(value)[0],
      ]),
    );
    const row = rowSchema.parse(raw);
    if (id !== String(row.id)) throw new Error('Legacy ID mismatch');
    const category = row.category ?? (row.kind === 'Аксесоар' ? 'Аксесоар' : 'Гривни');
    const known = row.stock !== null && row.price !== null && !row.custom;
    const product = productInputSchema.parse({
      names: { bg: row.name, en: translateLegacy(row.name) },
      descriptions: { bg: row.kind, en: translateLegacy(row.kind) },
      category: { bg: category, en: translateLegacy(category) },
      active: known && !/[а-яА-Я]/.test(translateLegacy(row.name)),
      images: [],
      variants: [
        {
          sku: 'FIREBASE-' + id,
          names: { bg: 'Стандартен', en: 'Standard' },
          priceCents: row.price === null ? null : Math.round(row.price * 100),
          fulfillment: known ? 'stock' : 'unspecified',
          stock: known ? row.stock : null,
        },
      ],
    });
    return { legacyId: id, product, image: row.image ?? '', custom: row.custom ?? false };
  });
}
export function legacyImage(value: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(value);
  if (!match?.[1] || !match[2]) throw new Error('Invalid legacy image');
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) throw new Error('Legacy image too large');
  return { buffer, mimetype: match[1] };
}
